from __future__ import annotations

import hashlib
import hmac
import json
import math
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Mapping, Optional

FEATURES = [
    "monthlyRevenue",
    "fundingNeed",
    "yearsOperating",
    "creditScore",
    "businessStage",
]
TRANSFORM_VERSION = "funding-readiness-v1"
STAGE_VALUES = {
    "idea": 0.0,
    "pre-revenue": 0.2,
    "operating": 0.6,
    "growth": 0.8,
    "scaling": 1.0,
}
CREDIT_VALUES = {
    "unknown": 575.0,
    "poor": 525.0,
    "fair": 625.0,
    "good": 725.0,
    "excellent": 800.0,
}


class ArtifactValidationError(ValueError):
    pass


def canonical_json(value: Mapping[str, Any]) -> bytes:
    return json.dumps(value, sort_keys=True, separators=(",", ":"), default=str).encode("utf-8")


def artifact_payload(artifact: Mapping[str, Any]) -> Dict[str, Any]:
    return {
        key: value
        for key, value in artifact.items()
        if key not in {"artifact_sha256", "signature"}
    }


def artifact_digest(artifact: Mapping[str, Any]) -> str:
    return hashlib.sha256(canonical_json(artifact_payload(artifact))).hexdigest()


def sign_artifact(artifact: Mapping[str, Any], signing_key: str) -> str:
    return hmac.new(
        signing_key.encode("utf-8"),
        canonical_json(artifact_payload(artifact)),
        hashlib.sha256,
    ).hexdigest()


def normalize_credit(value: Any) -> float:
    if isinstance(value, (int, float)):
        return min(max(float(value), 300.0), 850.0)
    text = str(value or "unknown").strip().lower()
    if any(token in text for token in ("excellent", "750", "800")):
        return CREDIT_VALUES["excellent"]
    if any(token in text for token in ("good", "700")):
        return CREDIT_VALUES["good"]
    if any(token in text for token in ("fair", "600", "650")):
        return CREDIT_VALUES["fair"]
    if any(token in text for token in ("poor", "500")):
        return CREDIT_VALUES["poor"]
    return CREDIT_VALUES["unknown"]


def feature_vector(features: Mapping[str, Any]) -> List[float]:
    monthly_revenue = max(0.0, float(features.get("monthlyRevenue") or 0.0))
    funding_need = max(0.0, float(features.get("fundingNeed") or 0.0))
    years_operating = min(max(float(features.get("yearsOperating") or 0.0), 0.0), 50.0)
    credit = normalize_credit(
        features.get("creditScore", features.get("creditScoreRange"))
    )
    stage = STAGE_VALUES.get(
        str(features.get("businessStage", "unknown")).strip().lower(),
        0.0,
    )
    return [
        math.log1p(monthly_revenue) / 15.0,
        math.log1p(funding_need) / 15.0,
        years_operating / 50.0,
        credit / 850.0,
        stage,
    ]


def sigmoid(value: float) -> float:
    value = max(-30.0, min(30.0, value))
    return 1.0 / (1.0 + math.exp(-value))


@dataclass(frozen=True)
class LoadedModel:
    model_version: str
    model_type: str
    feature_schema_version: str
    transform_version: str
    features: List[str]
    weights: Dict[str, float]
    bias: float
    artifact_sha256: str
    dataset_sha256: Optional[str]
    metrics: Dict[str, Any]
    fairness: Dict[str, Any]
    advisory_only: bool
    source_path: str

    def predict(self, governed_features: Mapping[str, Any]) -> float:
        vector = feature_vector(governed_features)
        linear = self.bias + sum(
            float(self.weights[name]) * value
            for name, value in zip(self.features, vector)
        )
        return max(0.0001, min(sigmoid(linear), 0.9999))


def load_model_artifact(
    path: Path,
    *,
    expected_sha256: Optional[str] = None,
    signing_key: Optional[str] = None,
    required_schema_version: Optional[str] = None,
) -> LoadedModel:
    raw = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(raw, dict):
        raise ArtifactValidationError("Model artifact must be a JSON object")

    required = {
        "model_version",
        "model_type",
        "feature_schema_version",
        "transform_version",
        "features",
        "weights",
        "bias",
    }
    missing = required.difference(raw)
    if missing:
        raise ArtifactValidationError(f"Model artifact is missing fields: {sorted(missing)}")
    if raw["model_type"] != "logistic_regression":
        raise ArtifactValidationError("Only logistic_regression artifacts are supported")
    if raw["transform_version"] != TRANSFORM_VERSION:
        raise ArtifactValidationError(
            f"Unsupported transform version: {raw['transform_version']}"
        )
    if list(raw["features"]) != FEATURES:
        raise ArtifactValidationError("Artifact feature ordering does not match runtime")
    if required_schema_version and raw["feature_schema_version"] != required_schema_version:
        raise ArtifactValidationError("Feature schema version is incompatible")

    weights = raw["weights"]
    if not isinstance(weights, dict) or set(weights) != set(FEATURES):
        raise ArtifactValidationError("Artifact weights do not match governed features")
    for name in FEATURES:
        if not isinstance(weights[name], (int, float)) or not math.isfinite(float(weights[name])):
            raise ArtifactValidationError(f"Invalid model weight: {name}")
    if not isinstance(raw["bias"], (int, float)) or not math.isfinite(float(raw["bias"])):
        raise ArtifactValidationError("Invalid model bias")

    digest = artifact_digest(raw)
    declared_digest = raw.get("artifact_sha256")
    if declared_digest and not hmac.compare_digest(str(declared_digest), digest):
        raise ArtifactValidationError("Artifact self-declared SHA-256 does not match")
    if expected_sha256 and not hmac.compare_digest(expected_sha256.lower(), digest.lower()):
        raise ArtifactValidationError("Artifact SHA-256 does not match configured digest")

    declared_signature = raw.get("signature")
    if signing_key:
        if not declared_signature:
            raise ArtifactValidationError("Signed model artifact is required")
        expected_signature = sign_artifact(raw, signing_key)
        if not hmac.compare_digest(str(declared_signature), expected_signature):
            raise ArtifactValidationError("Model artifact signature is invalid")

    return LoadedModel(
        model_version=str(raw["model_version"]),
        model_type=str(raw["model_type"]),
        feature_schema_version=str(raw["feature_schema_version"]),
        transform_version=str(raw["transform_version"]),
        features=list(raw["features"]),
        weights={name: float(weights[name]) for name in FEATURES},
        bias=float(raw["bias"]),
        artifact_sha256=digest,
        dataset_sha256=(
            str(raw["dataset_sha256"]) if raw.get("dataset_sha256") else None
        ),
        metrics=dict(raw.get("metrics") or {}),
        fairness=dict(raw.get("fairness") or {}),
        advisory_only=bool(raw.get("advisory_only", True)),
        source_path=str(path),
    )
