#!/usr/bin/env python3
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import math
import os
import random
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Sequence, Tuple

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from model_runtime import (  # noqa: E402
    FEATURES,
    TRANSFORM_VERSION,
    artifact_digest,
    feature_vector,
    sign_artifact,
    sigmoid,
)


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
    return feature_vector(row)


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
    positives = [score for label, score in zip(labels, scores) if label == 1]
    negatives = [score for label, score in zip(labels, scores) if label == 0]
    if not positives or not negatives:
        return 0.5
    wins = 0.0
    comparisons = 0
    for positive in positives:
        for negative in negatives:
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
    brier = sum((score - label) ** 2 for label, score in zip(labels, scores)) / max(1, len(labels))
    return {
        "accuracy": round(accuracy, 6),
        "precision": round(precision, 6),
        "recall": round(recall, 6),
        "f1": round(f1, 6),
        "auc": round(auc_score(labels, scores), 6),
        "brier_score": round(brier, 6),
        "true_positives": tp,
        "false_positives": fp,
        "true_negatives": tn,
        "false_negatives": fn,
    }


def wilson_interval(successes: int, total: int, z: float = 1.96) -> Tuple[float, float]:
    if total <= 0:
        return (0.0, 1.0)
    proportion = successes / total
    denominator = 1 + z * z / total
    center = (proportion + z * z / (2 * total)) / denominator
    margin = (
        z
        * math.sqrt(proportion * (1 - proportion) / total + z * z / (4 * total * total))
        / denominator
    )
    return (max(0.0, center - margin), min(1.0, center + margin))


def fairness_metrics(
    rows: Sequence[Dict[str, str]],
    labels: Sequence[int],
    scores: Sequence[float],
    minimum_group_size: int,
) -> Dict[str, object]:
    groups: Dict[str, List[Tuple[int, float]]] = {}
    for row, label, score in zip(rows, labels, scores):
        group = row.get("ownerDemographicGroup", "unspecified").strip() or "unspecified"
        groups.setdefault(group, []).append((label, score))

    group_metrics: Dict[str, Dict[str, object]] = {}
    for group, values in groups.items():
        actual = [label for label, _ in values]
        group_scores = [score for _, score in values]
        guesses = [1 if score >= 0.5 else 0 for score in group_scores]
        tp = sum(1 for label, guess in zip(actual, guesses) if label == 1 and guess == 1)
        fp = sum(1 for label, guess in zip(actual, guesses) if label == 0 and guess == 1)
        tn = sum(1 for label, guess in zip(actual, guesses) if label == 0 and guess == 0)
        fn = sum(1 for label, guess in zip(actual, guesses) if label == 1 and guess == 0)
        positive_rate = sum(guesses) / max(1, len(guesses))
        tpr = tp / max(1, tp + fn)
        fpr = fp / max(1, fp + tn)
        actual_rate = sum(actual) / max(1, len(actual))
        mean_score = sum(group_scores) / max(1, len(group_scores))
        interval = wilson_interval(sum(guesses), len(guesses))
        group_metrics[group] = {
            "sample_size": len(values),
            "meets_minimum_sample": len(values) >= minimum_group_size,
            "positive_rate": round(positive_rate, 6),
            "true_positive_rate": round(tpr, 6),
            "false_positive_rate": round(fpr, 6),
            "actual_positive_rate": round(actual_rate, 6),
            "mean_prediction": round(mean_score, 6),
            "calibration_gap": round(abs(mean_score - actual_rate), 6),
            "positive_rate_confidence_interval_95": [round(interval[0], 6), round(interval[1], 6)],
        }

    eligible = [
        metrics
        for metrics in group_metrics.values()
        if bool(metrics["meets_minimum_sample"])
    ]

    def maximum_gap(metric: str) -> float:
        values = [float(item[metric]) for item in eligible]
        return max(values) - min(values) if len(values) > 1 else 0.0

    return {
        "groups": group_metrics,
        "minimum_group_size": minimum_group_size,
        "maximum_positive_rate_gap": round(maximum_gap("positive_rate"), 6),
        "maximum_true_positive_rate_gap": round(maximum_gap("true_positive_rate"), 6),
        "maximum_false_positive_rate_gap": round(maximum_gap("false_positive_rate"), 6),
        "maximum_calibration_gap": round(
            max((float(item["calibration_gap"]) for item in eligible), default=0.0),
            6,
        ),
        "note": "Sensitive attributes are used only for evaluation and are excluded from model features.",
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Train a signed VentureGuide advisory model")
    parser.add_argument("--dataset", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--version", required=True)
    parser.add_argument("--feature-schema-version", default="1.0.0")
    parser.add_argument("--epochs", type=int, default=1500)
    parser.add_argument("--learning-rate", type=float, default=0.15)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--minimum-group-size", type=int, default=30)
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
    fairness = fairness_metrics(
        test_rows,
        y_test,
        scores,
        max(5, args.minimum_group_size),
    )
    dataset_hash = hashlib.sha256(args.dataset.read_bytes()).hexdigest()

    eligible = (
        len(test_rows) >= 100
        and metrics["auc"] >= 0.75
        and metrics["f1"] >= 0.70
        and metrics["brier_score"] <= 0.20
        and fairness["maximum_positive_rate_gap"] <= 0.10
        and fairness["maximum_true_positive_rate_gap"] <= 0.10
        and fairness["maximum_false_positive_rate_gap"] <= 0.10
        and fairness["maximum_calibration_gap"] <= 0.10
    )

    artifact: Dict[str, object] = {
        "model_version": args.version,
        "model_type": "logistic_regression",
        "advisory_only": True,
        "feature_schema_version": args.feature_schema_version,
        "transform_version": TRANSFORM_VERSION,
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
            "eligible": eligible,
            "requires_human_approval": True,
            "requires_shadow_period": True,
            "requires_rollback_artifact": True,
            "may_not_be_used_for_underwriting_or_credit_decisions": True,
        },
    }
    artifact["artifact_sha256"] = artifact_digest(artifact)
    signing_key = os.getenv("MODEL_ARTIFACT_SIGNING_KEY", "").strip()
    if signing_key:
        artifact["signature"] = sign_artifact(artifact, signing_key)

    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(artifact, indent=2, sort_keys=True), encoding="utf-8")
    print(json.dumps({"metrics": metrics, "promotion_eligible": eligible}, sort_keys=True))


if __name__ == "__main__":
    main()
