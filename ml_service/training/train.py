#!/usr/bin/env python3
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import math
import random
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Sequence, Tuple

FEATURES = ["monthlyRevenue", "fundingNeed", "yearsOperating", "creditScore", "businessStage"]
STAGE_VALUES = {
    "idea": 0.0,
    "pre-revenue": 0.2,
    "operating": 0.6,
    "growth": 0.8,
    "scaling": 1.0,
}


def sigmoid(value: float) -> float:
    value = max(-30.0, min(30.0, value))
    return 1.0 / (1.0 + math.exp(-value))


def read_rows(path: Path) -> List[Dict[str, str]]:
    with path.open(newline="", encoding="utf-8") as handle:
        rows = list(csv.DictReader(handle))
    if not rows:
        raise ValueError("Training dataset is empty")
    required = set(FEATURES + ["approved"])
    missing = required.difference(rows[0].keys())
    if missing:
        raise ValueError(f"Dataset is missing columns: {sorted(missing)}")
    return rows


def row_to_vector(row: Dict[str, str]) -> List[float]:
    stage = STAGE_VALUES.get(row["businessStage"].strip().lower(), 0.0)
    return [
        math.log1p(max(0.0, float(row["monthlyRevenue"]))) / 15.0,
        math.log1p(max(0.0, float(row["fundingNeed"]))) / 15.0,
        min(max(float(row["yearsOperating"]), 0.0), 50.0) / 50.0,
        min(max(float(row["creditScore"]), 300.0), 850.0) / 850.0,
        stage,
    ]


def train(
    x_train: Sequence[Sequence[float]],
    y_train: Sequence[int],
    epochs: int,
    learning_rate: float,
) -> Tuple[List[float], float]:
    weights = [0.0 for _ in FEATURES]
    bias = 0.0
    count = float(len(x_train))

    for _ in range(epochs):
        weight_gradient = [0.0 for _ in FEATURES]
        bias_gradient = 0.0
        for vector, label in zip(x_train, y_train):
            prediction = sigmoid(sum(w * x for w, x in zip(weights, vector)) + bias)
            error = prediction - label
            for index, value in enumerate(vector):
                weight_gradient[index] += error * value
            bias_gradient += error
        for index in range(len(weights)):
            weights[index] -= learning_rate * weight_gradient[index] / count
        bias -= learning_rate * bias_gradient / count

    return weights, bias


def predictions(
    vectors: Sequence[Sequence[float]], weights: Sequence[float], bias: float
) -> List[float]:
    return [sigmoid(sum(w * x for w, x in zip(weights, vector)) + bias) for vector in vectors]


def auc_score(labels: Sequence[int], scores: Sequence[float]) -> float:
    positives = [(score, index) for index, (label, score) in enumerate(zip(labels, scores)) if label == 1]
    negatives = [(score, index) for index, (label, score) in enumerate(zip(labels, scores)) if label == 0]
    if not positives or not negatives:
        return 0.5
    wins = 0.0
    comparisons = 0
    for positive, _ in positives:
        for negative, _ in negatives:
            comparisons += 1
            if positive > negative:
                wins += 1.0
            elif positive == negative:
                wins += 0.5
    return wins / comparisons


def classification_metrics(labels: Sequence[int], scores: Sequence[float]) -> Dict[str, float]:
    predicted = [1 if score >= 0.5 else 0 for score in scores]
    tp = sum(1 for actual, guess in zip(labels, predicted) if actual == 1 and guess == 1)
    fp = sum(1 for actual, guess in zip(labels, predicted) if actual == 0 and guess == 1)
    tn = sum(1 for actual, guess in zip(labels, predicted) if actual == 0 and guess == 0)
    fn = sum(1 for actual, guess in zip(labels, predicted) if actual == 1 and guess == 0)
    precision = tp / max(1, tp + fp)
    recall = tp / max(1, tp + fn)
    f1 = 2 * precision * recall / max(1e-12, precision + recall)
    accuracy = (tp + tn) / max(1, len(labels))
    return {
        "accuracy": round(accuracy, 6),
        "precision": round(precision, 6),
        "recall": round(recall, 6),
        "f1": round(f1, 6),
        "auc": round(auc_score(labels, scores), 6),
    }


def fairness_metrics(
    rows: Sequence[Dict[str, str]], scores: Sequence[float]
) -> Dict[str, object]:
    rates: Dict[str, List[int]] = {}
    for row, score in zip(rows, scores):
        group = row.get("ownerDemographicGroup", "unspecified").strip() or "unspecified"
        rates.setdefault(group, []).append(1 if score >= 0.5 else 0)
    group_rates = {
        group: round(sum(values) / max(1, len(values)), 6)
        for group, values in rates.items()
    }
    values = list(group_rates.values())
    gap = max(values) - min(values) if len(values) > 1 else 0.0
    return {
        "positive_rate_by_group": group_rates,
        "maximum_positive_rate_gap": round(gap, 6),
        "note": "Sensitive attributes are used only for audit metrics and are excluded from model features.",
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Train a versioned VentureGuide funding-readiness model")
    parser.add_argument("--dataset", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--version", required=True)
    parser.add_argument("--epochs", type=int, default=1500)
    parser.add_argument("--learning-rate", type=float, default=0.15)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    rows = read_rows(args.dataset)
    random.Random(args.seed).shuffle(rows)
    split = max(1, int(len(rows) * 0.8))
    train_rows, test_rows = rows[:split], rows[split:]
    if not test_rows:
        test_rows = train_rows

    x_train = [row_to_vector(row) for row in train_rows]
    y_train = [int(row["approved"]) for row in train_rows]
    x_test = [row_to_vector(row) for row in test_rows]
    y_test = [int(row["approved"]) for row in test_rows]

    weights, bias = train(x_train, y_train, args.epochs, args.learning_rate)
    scores = predictions(x_test, weights, bias)
    metrics = classification_metrics(y_test, scores)
    fairness = fairness_metrics(test_rows, scores)
    dataset_hash = hashlib.sha256(args.dataset.read_bytes()).hexdigest()

    artifact = {
        "model_version": args.version,
        "model_type": "logistic_regression",
        "feature_schema_version": "1.0.0",
        "features": FEATURES,
        "weights": dict(zip(FEATURES, weights)),
        "bias": bias,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "training_rows": len(train_rows),
        "evaluation_rows": len(test_rows),
        "dataset_sha256": dataset_hash,
        "metrics": metrics,
        "fairness": fairness,
        "promotion_recommendation": {
            "eligible": metrics["auc"] >= 0.75
            and metrics["f1"] >= 0.70
            and fairness["maximum_positive_rate_gap"] <= 0.10,
            "requires_human_approval": True,
        },
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(artifact, indent=2, sort_keys=True), encoding="utf-8")
    print(json.dumps(artifact["metrics"], sort_keys=True))


if __name__ == "__main__":
    main()
