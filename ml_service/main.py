from __future__ import annotations

import os
import time
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field


ML_SERVICE_TOKEN = os.getenv("ML_SERVICE_TOKEN", "")
MODEL_VERSION = os.getenv("MODEL_VERSION", "heuristic-shadow-v1")


class PredictionRequest(BaseModel):
    purpose: str = Field(default="funding_readiness")
    features: Dict[str, Any] = Field(default_factory=dict)
    shadow: bool = True


class PredictionResponse(BaseModel):
    ok: bool
    model_version: str
    prediction: float
    label: str
    confidence: str
    shadow: bool
    explanations: List[str]
    latency_ms: int


app = FastAPI(title="VentureGuide ML Service", version="1.0.0")


def authorize(authorization: Optional[str]) -> None:
    if not ML_SERVICE_TOKEN:
        raise HTTPException(
            status_code=503,
            detail="ML service token is not configured",
        )

    expected = f"Bearer {ML_SERVICE_TOKEN}"
    if authorization != expected:
        raise HTTPException(status_code=401, detail="Unauthorized")


def score_heuristic(features: Dict[str, Any]) -> tuple[float, List[str]]:
    score = 0.5
    explanations: List[str] = []

    revenue = features.get("monthlyRevenue")
    funding_need = features.get("fundingNeed")
    credit_range = str(features.get("creditScoreRange", "")).lower()
    business_stage = str(features.get("businessStage", "")).lower()

    if isinstance(revenue, (int, float)) and revenue > 10000:
        score += 0.15
        explanations.append("Monthly revenue is above early-stage baseline.")

    if isinstance(funding_need, (int, float)) and funding_need <= 50000:
        score += 0.1
        explanations.append(
            "Funding need is within common small-business approval range.",
        )

    if "700" in credit_range or "excellent" in credit_range or "good" in credit_range:
        score += 0.15
        explanations.append("Credit range appears favorable.")

    if business_stage in {"operating", "growth", "scaling"}:
        score += 0.1
        explanations.append("Business stage indicates operating history.")

    score = max(0.01, min(score, 0.99))

    if not explanations:
        explanations.append(
            "Prediction uses baseline heuristic due to limited features.",
        )

    return score, explanations


@app.get("/health")
def health() -> Dict[str, str]:
    return {
        "status": "ok",
        "model_version": MODEL_VERSION,
    }


@app.post("/predict", response_model=PredictionResponse)
def predict(
    request: PredictionRequest,
    authorization: Optional[str] = Header(default=None),
) -> PredictionResponse:
    authorize(authorization)

    started = time.time()
    score, explanations = score_heuristic(request.features)

    if score >= 0.75:
        label = "strong"
        confidence = "medium"
    elif score >= 0.55:
        label = "moderate"
        confidence = "low"
    else:
        label = "weak"
        confidence = "low"

    return PredictionResponse(
        ok=True,
        model_version=MODEL_VERSION,
        prediction=round(score, 4),
        label=label,
        confidence=confidence,
        shadow=request.shadow,
        explanations=explanations,
        latency_ms=int((time.time() - started) * 1000),
    )
