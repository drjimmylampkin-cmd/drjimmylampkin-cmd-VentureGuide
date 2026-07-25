from __future__ import annotations

import hashlib
import json
import os
import threading
import time
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import psycopg
from fastapi import FastAPI, Header, HTTPException, Response
from pydantic import BaseModel, Field

from model_runtime import (
    ArtifactValidationError,
    LoadedModel,
    load_model_artifact,
    normalize_credit,
)

BASE_DIR = Path(__file__).resolve().parent
ML_SERVICE_TOKEN = os.getenv("ML_SERVICE_TOKEN", "")
DATABASE_URL = os.getenv("DATABASE_URL", "")
MODEL_ARTIFACT_PATH = os.getenv("MODEL_ARTIFACT_PATH", "").strip()
CHALLENGER_ARTIFACT_PATH = os.getenv("CHALLENGER_ARTIFACT_PATH", "").strip()
MODEL_ARTIFACT_SHA256 = os.getenv("MODEL_ARTIFACT_SHA256", "").strip() or None
CHALLENGER_ARTIFACT_SHA256 = os.getenv("CHALLENGER_ARTIFACT_SHA256", "").strip() or None
MODEL_ARTIFACT_SIGNING_KEY = os.getenv("MODEL_ARTIFACT_SIGNING_KEY", "").strip() or None
FEATURE_PRODUCTION_ML = os.getenv("FEATURE_PRODUCTION_ML", "false").lower() == "true"
ML_AUDIT_REQUIRED = os.getenv(
    "ML_AUDIT_REQUIRED", "true" if os.getenv("NODE_ENV") == "production" else "false"
).lower() == "true"
FEATURE_SCHEMA = json.loads(
    (BASE_DIR / "feature_schema.json").read_text(encoding="utf-8")
)
MODEL_REGISTRY = json.loads(
    (BASE_DIR / "model_registry.json").read_text(encoding="utf-8")
)
METRIC_LOCK = threading.Lock()
ACTIVE_MODEL: Optional[LoadedModel] = None
CHALLENGER_MODEL: Optional[LoadedModel] = None
MODEL_LOAD_ERROR: Optional[str] = None

METRICS: Dict[str, float] = {
    "predictions_total": 0,
    "prediction_errors_total": 0,
    "feedback_total": 0,
    "drift_warnings_total": 0,
    "latency_ms_total": 0,
    "audit_errors_total": 0,
}


class PredictionRequest(BaseModel):
    purpose: str = Field(default="funding_readiness")
    features: Dict[str, Any] = Field(default_factory=dict)
    shadow: bool = True
    request_id: Optional[str] = None
    subject_user_id: Optional[str] = None
    organization_id: Optional[str] = None
    context: Dict[str, Any] = Field(default_factory=dict)


class ModelResult(BaseModel):
    model_version: str
    artifact_sha256: str
    prediction: float
    label: str
    confidence: str
    explanations: List[str]
    advisory_only: bool = True


class PredictionResponse(BaseModel):
    ok: bool
    request_id: str
    model_version: str
    artifact_sha256: str
    prediction: float
    label: str
    confidence: str
    shadow: bool
    advisory_only: bool
    explanations: List[str]
    challenger: Optional[ModelResult] = None
    feature_schema_version: str
    transform_version: str
    drift_warnings: List[str]
    latency_ms: int


class FeedbackRequest(BaseModel):
    request_id: str
    outcome: str
    accepted: Optional[bool] = None
    reviewer_user_id: Optional[str] = None
    notes: Optional[str] = Field(default=None, max_length=4000)
    metadata: Dict[str, Any] = Field(default_factory=dict)


app = FastAPI(title="VentureGuide ML Service", version="3.0.0")


def authorize(authorization: Optional[str]) -> None:
    if not ML_SERVICE_TOKEN:
        raise HTTPException(
            status_code=503, detail="ML service token is not configured"
        )
    if authorization != f"Bearer {ML_SERVICE_TOKEN}":
        raise HTTPException(status_code=401, detail="Unauthorized")


def canonical_hash(value: Dict[str, Any]) -> str:
    encoded = json.dumps(
        value, sort_keys=True, separators=(",", ":"), default=str
    )
    return hashlib.sha256(encoded.encode("utf-8")).hexdigest()


def increment_metric(name: str, value: float = 1.0) -> None:
    with METRIC_LOCK:
        METRICS[name] = METRICS.get(name, 0) + value


def connect_db() -> psycopg.Connection[Any]:
    if not DATABASE_URL:
        raise RuntimeError("DATABASE_URL is not configured")
    return psycopg.connect(DATABASE_URL, connect_timeout=5, autocommit=False)


def load_configured_models() -> None:
    global ACTIVE_MODEL, CHALLENGER_MODEL, MODEL_LOAD_ERROR
    MODEL_LOAD_ERROR = None
    try:
        if MODEL_ARTIFACT_PATH:
            ACTIVE_MODEL = load_model_artifact(
                Path(MODEL_ARTIFACT_PATH),
                expected_sha256=MODEL_ARTIFACT_SHA256,
                signing_key=MODEL_ARTIFACT_SIGNING_KEY,
                required_schema_version=FEATURE_SCHEMA["schema_version"],
            )
        else:
            ACTIVE_MODEL = None

        if CHALLENGER_ARTIFACT_PATH:
            CHALLENGER_MODEL = load_model_artifact(
                Path(CHALLENGER_ARTIFACT_PATH),
                expected_sha256=CHALLENGER_ARTIFACT_SHA256,
                signing_key=MODEL_ARTIFACT_SIGNING_KEY,
                required_schema_version=FEATURE_SCHEMA["schema_version"],
            )
        else:
            CHALLENGER_MODEL = None

        if FEATURE_PRODUCTION_ML and ACTIVE_MODEL is None:
            raise ArtifactValidationError(
                "FEATURE_PRODUCTION_ML requires MODEL_ARTIFACT_PATH"
            )
        if FEATURE_PRODUCTION_ML and ACTIVE_MODEL and ACTIVE_MODEL.advisory_only is False:
            raise ArtifactValidationError(
                "VentureGuide models must remain advisory-only"
            )
    except Exception as error:
        ACTIVE_MODEL = None
        CHALLENGER_MODEL = None
        MODEL_LOAD_ERROR = str(error)


def validate_features(features: Dict[str, Any]) -> Tuple[Dict[str, Any], List[str], List[str]]:
    governed: Dict[str, Any] = {}
    warnings: List[str] = []
    excluded: List[str] = []
    definitions = FEATURE_SCHEMA["features"]
    scoring_exclusions = set(FEATURE_SCHEMA.get("scoring_exclusions", []))

    for name, value in features.items():
        definition = definitions.get(name)
        if not definition:
            warnings.append(f"Unknown feature ignored by governed schema: {name}")
            continue
        if name in scoring_exclusions or definition.get("sensitive") is True:
            excluded.append(name)
            continue

        expected = definition.get("type")
        if expected == "number":
            if not isinstance(value, (int, float)) or isinstance(value, bool):
                warnings.append(f"Feature {name} must be numeric and was ignored.")
                continue
            minimum = definition.get("minimum")
            maximum = definition.get("maximum")
            if minimum is not None and value < minimum:
                warnings.append(f"Feature {name} is below the governed minimum.")
                continue
            if maximum is not None and value > maximum:
                warnings.append(f"Feature {name} is above the governed maximum.")
                continue
        elif expected == "string":
            if not isinstance(value, str):
                warnings.append(f"Feature {name} must be a string and was ignored.")
                continue
            allowed = definition.get("allowed")
            if allowed and value.strip().lower() not in allowed:
                warnings.append(f"Feature {name} is outside the governed values.")
                continue
        governed[name] = value

    return governed, warnings, sorted(excluded)


def drift_warnings(features: Dict[str, Any]) -> List[str]:
    warnings: List[str] = []
    for name, limits in MODEL_REGISTRY.get("drift_baseline", {}).items():
        value = features.get(name)
        if not isinstance(value, (int, float)) or isinstance(value, bool):
            continue
        if value < limits["minimum"] or value > limits["maximum"]:
            warnings.append(f"{name} is outside the model baseline range")
    return warnings


def heuristic_score(features: Dict[str, Any]) -> Tuple[float, List[str]]:
    score = 0.5
    explanations: List[str] = []
    revenue = features.get("monthlyRevenue")
    funding_need = features.get("fundingNeed")
    credit = normalize_credit(features.get("creditScoreRange"))
    stage = str(features.get("businessStage", "unknown")).lower()
    years = features.get("yearsOperating")

    if isinstance(revenue, (int, float)) and revenue > 10_000:
        score += 0.15
        explanations.append("Monthly revenue is above the early-stage baseline.")
    if isinstance(funding_need, (int, float)) and funding_need <= 50_000:
        score += 0.10
        explanations.append("Funding need is within a common small-business range.")
    if credit >= 700:
        score += 0.15
        explanations.append("Credit range appears favorable.")
    if stage in {"operating", "growth", "scaling"}:
        score += 0.10
        explanations.append("Business stage indicates operating history.")
    if isinstance(years, (int, float)) and years >= 2:
        score += 0.05
        explanations.append("Operating history is at least two years.")
    if not explanations:
        explanations.append("Baseline advisory score used because validated features were limited.")
    return max(0.01, min(score, 0.99)), explanations


def classify(score: float) -> Tuple[str, str]:
    if score >= 0.75:
        return "strong", "medium"
    if score >= 0.55:
        return "moderate", "low"
    return "weak", "low"


def build_model_result(
    features: Dict[str, Any], model: Optional[LoadedModel]
) -> ModelResult:
    if model:
        score = model.predict(features)
        version = model.model_version
        artifact_sha = model.artifact_sha256
        explanations = [
            "Score produced from a verified versioned logistic-regression artifact.",
            "The result is advisory and is not an underwriting or credit decision.",
        ]
        advisory_only = model.advisory_only
    else:
        score, explanations = heuristic_score(features)
        version = "heuristic-shadow-v1"
        artifact_sha = hashlib.sha256(version.encode("utf-8")).hexdigest()
        advisory_only = True
    label, confidence = classify(score)
    return ModelResult(
        model_version=version,
        artifact_sha256=artifact_sha,
        prediction=round(score, 6),
        label=label,
        confidence=confidence,
        explanations=explanations,
        advisory_only=advisory_only,
    )


def register_model_version(connection: psycopg.Connection[Any], model: LoadedModel) -> str:
    with connection.cursor() as cursor:
        cursor.execute(
            """
            INSERT INTO ml_models (purpose, name, description, advisory_only)
            VALUES ('funding_readiness', 'ventureguide-funding-readiness',
                    'Advisory readiness guidance; not underwriting or credit decisioning.', true)
            ON CONFLICT (purpose, name)
            DO UPDATE SET advisory_only = true
            RETURNING id
            """
        )
        model_id = str(cursor.fetchone()[0])
        cursor.execute(
            """
            INSERT INTO ml_model_versions (
              model_id, version, stage, artifact_uri, artifact_sha256,
              feature_schema_version, transform_version, dataset_sha256,
              metrics, fairness_metrics, promotion_criteria, trained_at
            ) VALUES (
              %s, %s, 'champion', %s, %s, %s, %s, %s,
              %s::jsonb, %s::jsonb, %s::jsonb, now()
            )
            ON CONFLICT (model_id, version)
            DO UPDATE SET
              artifact_uri = EXCLUDED.artifact_uri,
              artifact_sha256 = EXCLUDED.artifact_sha256,
              feature_schema_version = EXCLUDED.feature_schema_version,
              transform_version = EXCLUDED.transform_version,
              dataset_sha256 = EXCLUDED.dataset_sha256,
              metrics = EXCLUDED.metrics,
              fairness_metrics = EXCLUDED.fairness_metrics
            RETURNING id
            """,
            (
                model_id,
                model.model_version,
                model.source_path,
                model.artifact_sha256,
                model.feature_schema_version,
                model.transform_version,
                model.dataset_sha256,
                json.dumps(model.metrics),
                json.dumps(model.fairness),
                json.dumps({"requires_human_approval": True, "advisory_only": True}),
            ),
        )
        return str(cursor.fetchone()[0])


def persist_prediction(
    request: PredictionRequest,
    request_id: str,
    governed_features: Dict[str, Any],
    excluded_features: List[str],
    champion: ModelResult,
    challenger: Optional[ModelResult],
    schema_warnings: List[str],
    drift: List[str],
    latency_ms: int,
) -> None:
    try:
        with connect_db() as connection:
            model_version_id = (
                register_model_version(connection, ACTIVE_MODEL)
                if ACTIVE_MODEL
                else None
            )
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    INSERT INTO ml_predictions (
                      request_id, user_id, organization_id, purpose,
                      model_version_id, model_version, artifact_sha256,
                      feature_schema_version, input_hash, prediction, label,
                      confidence, shadow, advisory_only, explanations, warnings,
                      challenger_result, latency_ms
                    ) VALUES (
                      %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s,
                      %s, true, %s::jsonb, %s::jsonb, %s::jsonb, %s
                    )
                    RETURNING id
                    """,
                    (
                        request_id,
                        request.subject_user_id,
                        request.organization_id,
                        request.purpose,
                        model_version_id,
                        champion.model_version,
                        champion.artifact_sha256,
                        FEATURE_SCHEMA["schema_version"],
                        canonical_hash(governed_features),
                        champion.prediction,
                        champion.label,
                        champion.confidence,
                        request.shadow or ACTIVE_MODEL is None,
                        json.dumps(champion.explanations),
                        json.dumps(schema_warnings + drift),
                        json.dumps(challenger.model_dump() if challenger else None),
                        latency_ms,
                    ),
                )
                prediction_id = str(cursor.fetchone()[0])
                cursor.execute(
                    """
                    INSERT INTO ml_prediction_features (
                      prediction_id, governed_features, excluded_feature_names
                    ) VALUES (%s, %s::jsonb, %s::jsonb)
                    """,
                    (
                        prediction_id,
                        json.dumps(governed_features),
                        json.dumps(excluded_features),
                    ),
                )
            connection.commit()
    except Exception:
        increment_metric("audit_errors_total")
        if ML_AUDIT_REQUIRED:
            raise


def persist_feedback(request: FeedbackRequest) -> None:
    with connect_db() as connection:
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT id FROM ml_predictions WHERE request_id = %s LIMIT 1",
                (request.request_id,),
            )
            row = cursor.fetchone()
            if not row:
                raise LookupError("Prediction request was not found")
            cursor.execute(
                """
                INSERT INTO ml_feedback (
                  prediction_id, reviewer_user_id, outcome, accepted, notes, metadata
                ) VALUES (%s, %s, %s, %s, %s, %s::jsonb)
                """,
                (
                    row[0],
                    request.reviewer_user_id,
                    request.outcome,
                    request.accepted,
                    request.notes,
                    json.dumps(request.metadata),
                ),
            )
        connection.commit()


load_configured_models()


@app.get("/health")
def health() -> Dict[str, Any]:
    return {
        "status": "ok",
        "service_version": app.version,
        "model_version": ACTIVE_MODEL.model_version if ACTIVE_MODEL else "heuristic-shadow-v1",
        "artifact_sha256": ACTIVE_MODEL.artifact_sha256 if ACTIVE_MODEL else None,
        "challenger_version": CHALLENGER_MODEL.model_version if CHALLENGER_MODEL else None,
        "advisory_only": True,
    }


@app.get("/ready")
def ready() -> Dict[str, Any]:
    if not ML_SERVICE_TOKEN:
        raise HTTPException(status_code=503, detail="ML_SERVICE_TOKEN is not configured")
    if MODEL_LOAD_ERROR:
        raise HTTPException(status_code=503, detail=f"Model artifact failed validation: {MODEL_LOAD_ERROR}")
    if FEATURE_PRODUCTION_ML and not ACTIVE_MODEL:
        raise HTTPException(status_code=503, detail="Production ML artifact is not loaded")
    try:
        with connect_db() as connection:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
                cursor.fetchone()
    except Exception as error:
        raise HTTPException(status_code=503, detail=f"ML audit database unavailable: {error}") from error
    return {
        "status": "ready",
        "feature_schema_version": FEATURE_SCHEMA["schema_version"],
        "registry_version": MODEL_REGISTRY["registry_version"],
        "model_version": ACTIVE_MODEL.model_version if ACTIVE_MODEL else "heuristic-shadow-v1",
        "artifact_sha256": ACTIVE_MODEL.artifact_sha256 if ACTIVE_MODEL else None,
        "transform_version": ACTIVE_MODEL.transform_version if ACTIVE_MODEL else "heuristic",
        "production_ml": FEATURE_PRODUCTION_ML,
        "advisory_only": True,
    }


@app.get("/registry")
def registry(authorization: Optional[str] = Header(default=None)) -> Dict[str, Any]:
    authorize(authorization)
    return {
        **MODEL_REGISTRY,
        "runtime": {
            "champion": ACTIVE_MODEL.model_version if ACTIVE_MODEL else "heuristic-shadow-v1",
            "champion_artifact_sha256": ACTIVE_MODEL.artifact_sha256 if ACTIVE_MODEL else None,
            "challenger": CHALLENGER_MODEL.model_version if CHALLENGER_MODEL else None,
            "challenger_artifact_sha256": CHALLENGER_MODEL.artifact_sha256 if CHALLENGER_MODEL else None,
            "load_error": MODEL_LOAD_ERROR,
            "advisory_only": True,
        },
    }


@app.get("/metrics")
def metrics(authorization: Optional[str] = Header(default=None)) -> Response:
    authorize(authorization)
    with METRIC_LOCK:
        snapshot = dict(METRICS)
    prediction_count = max(1.0, snapshot["predictions_total"])
    model = ACTIVE_MODEL.model_version if ACTIVE_MODEL else "heuristic-shadow-v1"
    lines = [
        "# TYPE ventureguide_ml_predictions_total counter",
        f'ventureguide_ml_predictions_total{{model="{model}"}} {snapshot["predictions_total"]}',
        "# TYPE ventureguide_ml_prediction_errors_total counter",
        f'ventureguide_ml_prediction_errors_total{{model="{model}"}} {snapshot["prediction_errors_total"]}',
        "# TYPE ventureguide_ml_feedback_total counter",
        f"ventureguide_ml_feedback_total {snapshot['feedback_total']}",
        "# TYPE ventureguide_ml_drift_warnings_total counter",
        f"ventureguide_ml_drift_warnings_total {snapshot['drift_warnings_total']}",
        "# TYPE ventureguide_ml_audit_errors_total counter",
        f"ventureguide_ml_audit_errors_total {snapshot['audit_errors_total']}",
        "# TYPE ventureguide_ml_prediction_latency_ms gauge",
        f"ventureguide_ml_prediction_latency_ms {snapshot['latency_ms_total'] / prediction_count:.3f}",
        "",
    ]
    return Response(content="\n".join(lines), media_type="text/plain")


@app.post("/predict", response_model=PredictionResponse)
def predict(
    request: PredictionRequest,
    authorization: Optional[str] = Header(default=None),
) -> PredictionResponse:
    authorize(authorization)
    started = time.perf_counter()
    request_id = request.request_id or str(uuid.uuid4())

    try:
        governed, schema_warnings, excluded = validate_features(request.features)
        drift = drift_warnings(governed)
        champion = build_model_result(governed, ACTIVE_MODEL)
        challenger = (
            build_model_result(governed, CHALLENGER_MODEL)
            if CHALLENGER_MODEL
            else None
        )
        latency_ms = int((time.perf_counter() - started) * 1_000)
        increment_metric("predictions_total")
        increment_metric("latency_ms_total", latency_ms)
        increment_metric("drift_warnings_total", len(drift))

        persist_prediction(
            request,
            request_id,
            governed,
            excluded,
            champion,
            challenger,
            schema_warnings,
            drift,
            latency_ms,
        )

        return PredictionResponse(
            ok=True,
            request_id=request_id,
            model_version=champion.model_version,
            artifact_sha256=champion.artifact_sha256,
            prediction=champion.prediction,
            label=champion.label,
            confidence=champion.confidence,
            shadow=request.shadow or ACTIVE_MODEL is None,
            advisory_only=True,
            explanations=champion.explanations + schema_warnings,
            challenger=challenger,
            feature_schema_version=FEATURE_SCHEMA["schema_version"],
            transform_version=(
                ACTIVE_MODEL.transform_version if ACTIVE_MODEL else "heuristic"
            ),
            drift_warnings=drift,
            latency_ms=latency_ms,
        )
    except Exception as error:
        increment_metric("prediction_errors_total")
        raise HTTPException(status_code=503, detail=f"Prediction governance failed: {error}") from error


@app.post("/feedback")
def feedback(
    request: FeedbackRequest,
    authorization: Optional[str] = Header(default=None),
) -> Dict[str, Any]:
    authorize(authorization)
    try:
        persist_feedback(request)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except Exception as error:
        raise HTTPException(status_code=503, detail=f"Feedback persistence failed: {error}") from error
    increment_metric("feedback_total")
    return {"ok": True, "request_id": request.request_id}
