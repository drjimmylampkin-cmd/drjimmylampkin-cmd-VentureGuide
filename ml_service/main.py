from __future__ import annotations

import hashlib
import json
import os
import threading
import time
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, Header, HTTPException, Response
from pydantic import BaseModel, Field


BASE_DIR = Path(__file__).resolve().parent
ML_SERVICE_TOKEN = os.getenv("ML_SERVICE_TOKEN", "")
AUDIT_PATH = Path(os.getenv("PREDICTION_AUDIT_PATH", "/tmp/ventureguide-predictions.jsonl"))
FEEDBACK_PATH = Path(os.getenv("PREDICTION_FEEDBACK_PATH", "/tmp/ventureguide-feedback.jsonl"))
FEATURE_SCHEMA = json.loads((BASE_DIR / "feature_schema.json").read_text(encoding="utf-8"))
MODEL_REGISTRY = json.loads((BASE_DIR / "model_registry.json").read_text(encoding="utf-8"))
CHAMPION_VERSION = os.getenv("MODEL_VERSION", MODEL_REGISTRY["champion"])
CHALLENGER_VERSION = MODEL_REGISTRY.get("challenger")
WRITE_LOCK = threading.Lock()

METRICS: Dict[str, float] = {
    "predictions_total": 0,
    "prediction_errors_total": 0,
    "feedback_total": 0,
    "drift_warnings_total": 0,
    "latency_ms_total": 0,
}


class PredictionRequest(BaseModel):
    purpose: str = Field(default="funding_readiness")
    features: Dict[str, Any] = Field(default_factory=dict)
    shadow: bool = True
    request_id: Optional[str] = None


class ModelResult(BaseModel):
    model_version: str
    prediction: float
    label: str
    confidence: str
    explanations: List[str]


class PredictionResponse(BaseModel):
    ok: bool
    request_id: str
    model_version: str
    prediction: float
    label: str
    confidence: str
    shadow: bool
    explanations: List[str]
    challenger: Optional[ModelResult] = None
    feature_schema_version: str
    drift_warnings: List[str]
    latency_ms: int


class FeedbackRequest(BaseModel):
    request_id: str
    outcome: str
    accepted: Optional[bool] = None
    reviewer_id: Optional[str] = None
    notes: Optional[str] = None


app = FastAPI(title="VentureGuide ML Service", version="2.0.0")


def authorize(authorization: Optional[str]) -> None:
    if not ML_SERVICE_TOKEN:
        raise HTTPException(status_code=503, detail="ML service token is not configured")
    if authorization != f"Bearer {ML_SERVICE_TOKEN}":
        raise HTTPException(status_code=401, detail="Unauthorized")


def append_jsonl(path: Path, record: Dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with WRITE_LOCK:
        with path.open("a", encoding="utf-8") as handle:
            handle.write(json.dumps(record, sort_keys=True, default=str) + "\n")


def canonical_hash(value: Dict[str, Any]) -> str:
    encoded = json.dumps(value, sort_keys=True, separators=(",", ":"), default=str)
    return hashlib.sha256(encoded.encode("utf-8")).hexdigest()


def normalize_credit(value: Any) -> str:
    text = str(value or "unknown").strip().lower()
    if "excellent" in text or "750" in text or "800" in text:
        return "excellent"
    if "good" in text or "700" in text:
        return "good"
    if "fair" in text or "600" in text or "650" in text:
        return "fair"
    if "poor" in text or "500" in text:
        return "poor"
    return "unknown"


def validate_features(features: Dict[str, Any]) -> List[str]:
    warnings: List[str] = []
    definitions = FEATURE_SCHEMA["features"]
    for name, value in features.items():
        definition = definitions.get(name)
        if not definition:
            warnings.append(f"Unknown feature ignored by governed schema: {name}")
            continue
        expected = definition.get("type")
        if expected == "number" and not isinstance(value, (int, float)):
            warnings.append(f"Feature {name} must be numeric and was ignored.")
            continue
        if expected == "number":
            minimum = definition.get("minimum")
            maximum = definition.get("maximum")
            if minimum is not None and value < minimum:
                warnings.append(f"Feature {name} is below the governed minimum.")
            if maximum is not None and value > maximum:
                warnings.append(f"Feature {name} is above the governed maximum.")
    return warnings


def drift_warnings(features: Dict[str, Any]) -> List[str]:
    warnings: List[str] = []
    for name, limits in MODEL_REGISTRY.get("drift_baseline", {}).items():
        value = features.get(name)
        if not isinstance(value, (int, float)):
            continue
        if value < limits["minimum"] or value > limits["maximum"]:
            warnings.append(f"{name} is outside the model baseline range")
    return warnings


def score_model(features: Dict[str, Any], model_version: str) -> tuple[float, List[str]]:
    score = 0.5
    explanations: List[str] = []
    revenue = features.get("monthlyRevenue")
    funding_need = features.get("fundingNeed")
    credit_range = normalize_credit(features.get("creditScoreRange"))
    business_stage = str(features.get("businessStage", "unknown")).lower()
    years_operating = features.get("yearsOperating")

    if isinstance(revenue, (int, float)) and revenue > 10_000:
        score += 0.15
        explanations.append("Monthly revenue is above the early-stage baseline.")
    if isinstance(funding_need, (int, float)) and funding_need <= 50_000:
        score += 0.10
        explanations.append("Funding need is within a common small-business range.")
    if credit_range in {"good", "excellent"}:
        score += 0.15
        explanations.append("Credit range appears favorable.")
    if business_stage in {"operating", "growth", "scaling"}:
        score += 0.10
        explanations.append("Business stage indicates operating history.")

    if model_version == "heuristic-challenger-v2":
        if isinstance(years_operating, (int, float)) and years_operating >= 2:
            score += 0.05
            explanations.append("Operating history is at least two years.")
        if (
            isinstance(revenue, (int, float))
            and isinstance(funding_need, (int, float))
            and funding_need > 0
            and revenue * 12 >= funding_need
        ):
            score += 0.05
            explanations.append("Annualized revenue covers the requested funding amount.")

    if not explanations:
        explanations.append("Baseline score used because validated features were limited.")
    return max(0.01, min(score, 0.99)), explanations


def build_result(features: Dict[str, Any], model_version: str) -> ModelResult:
    score, explanations = score_model(features, model_version)
    if score >= 0.75:
        label, confidence = "strong", "medium"
    elif score >= 0.55:
        label, confidence = "moderate", "low"
    else:
        label, confidence = "weak", "low"
    return ModelResult(
        model_version=model_version,
        prediction=round(score, 4),
        label=label,
        confidence=confidence,
        explanations=explanations,
    )


@app.get("/health")
def health() -> Dict[str, Any]:
    return {
        "status": "ok",
        "service_version": app.version,
        "model_version": CHAMPION_VERSION,
        "challenger_version": CHALLENGER_VERSION,
    }


@app.get("/ready")
def ready() -> Dict[str, Any]:
    if not ML_SERVICE_TOKEN:
        raise HTTPException(status_code=503, detail="ML_SERVICE_TOKEN is not configured")
    return {
        "status": "ready",
        "feature_schema_version": FEATURE_SCHEMA["schema_version"],
        "registry_version": MODEL_REGISTRY["registry_version"],
    }


@app.get("/registry")
def registry(authorization: Optional[str] = Header(default=None)) -> Dict[str, Any]:
    authorize(authorization)
    return MODEL_REGISTRY


@app.get("/metrics")
def metrics(authorization: Optional[str] = Header(default=None)) -> Response:
    authorize(authorization)
    prediction_count = max(1.0, METRICS["predictions_total"])
    lines = [
        "# TYPE ventureguide_ml_predictions_total counter",
        f'ventureguide_ml_predictions_total{{model="{CHAMPION_VERSION}"}} {METRICS["predictions_total"]}',
        "# TYPE ventureguide_ml_prediction_errors_total counter",
        f'ventureguide_ml_prediction_errors_total{{model="{CHAMPION_VERSION}"}} {METRICS["prediction_errors_total"]}',
        "# TYPE ventureguide_ml_feedback_total counter",
        f"ventureguide_ml_feedback_total {METRICS['feedback_total']}",
        "# TYPE ventureguide_ml_drift_warnings_total counter",
        f"ventureguide_ml_drift_warnings_total {METRICS['drift_warnings_total']}",
        "# TYPE ventureguide_ml_prediction_latency_ms gauge",
        f"ventureguide_ml_prediction_latency_ms {METRICS['latency_ms_total'] / prediction_count:.3f}",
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
        schema_warnings = validate_features(request.features)
        drift = drift_warnings(request.features)
        champion = build_result(request.features, CHAMPION_VERSION)
        challenger = (
            build_result(request.features, CHALLENGER_VERSION)
            if CHALLENGER_VERSION
            else None
        )
        latency_ms = int((time.perf_counter() - started) * 1_000)
        METRICS["predictions_total"] += 1
        METRICS["latency_ms_total"] += latency_ms
        METRICS["drift_warnings_total"] += len(drift)

        audit_features = {
            key: value
            for key, value in request.features.items()
            if key not in FEATURE_SCHEMA.get("scoring_exclusions", [])
        }
        append_jsonl(
            AUDIT_PATH,
            {
                "event": "prediction",
                "request_id": request_id,
                "timestamp": time.time(),
                "purpose": request.purpose,
                "input_hash": canonical_hash(audit_features),
                "model_version": champion.model_version,
                "prediction": champion.prediction,
                "label": champion.label,
                "shadow": request.shadow,
                "challenger": challenger.model_dump() if challenger else None,
                "schema_warnings": schema_warnings,
                "drift_warnings": drift,
                "latency_ms": latency_ms,
            },
        )

        return PredictionResponse(
            ok=True,
            request_id=request_id,
            model_version=champion.model_version,
            prediction=champion.prediction,
            label=champion.label,
            confidence=champion.confidence,
            shadow=request.shadow,
            explanations=champion.explanations + schema_warnings,
            challenger=challenger,
            feature_schema_version=FEATURE_SCHEMA["schema_version"],
            drift_warnings=drift,
            latency_ms=latency_ms,
        )
    except Exception:
        METRICS["prediction_errors_total"] += 1
        raise


@app.post("/feedback")
def feedback(
    request: FeedbackRequest,
    authorization: Optional[str] = Header(default=None),
) -> Dict[str, Any]:
    authorize(authorization)
    append_jsonl(
        FEEDBACK_PATH,
        {
            "event": "human_feedback",
            "timestamp": time.time(),
            **request.model_dump(),
        },
    )
    METRICS["feedback_total"] += 1
    return {"ok": True, "request_id": request.request_id}
