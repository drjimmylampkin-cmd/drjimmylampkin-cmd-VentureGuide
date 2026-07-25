import json
import math
import tempfile
import unittest
from pathlib import Path

import main
from model_runtime import (
    ArtifactValidationError,
    FEATURES,
    TRANSFORM_VERSION,
    artifact_digest,
    feature_vector,
    load_model_artifact,
    sign_artifact,
    sigmoid,
)


class ModelGovernanceTests(unittest.TestCase):
    def test_heuristic_shadow_is_deterministic_and_advisory(self) -> None:
        features = {
            "monthlyRevenue": 25000,
            "fundingNeed": 40000,
            "creditScoreRange": "good",
            "businessStage": "growth",
            "yearsOperating": 3,
        }
        first = main.build_model_result(features, None)
        second = main.build_model_result(features, None)
        self.assertEqual(first, second)
        self.assertTrue(first.advisory_only)
        self.assertEqual(first.model_version, "heuristic-shadow-v1")

    def test_sensitive_feature_is_excluded_from_scoring_and_persistence(self) -> None:
        governed_a, warnings_a, excluded_a = main.validate_features(
            {
                "monthlyRevenue": 10000,
                "fundingNeed": 50000,
                "creditScoreRange": "fair",
                "businessStage": "operating",
                "ownerDemographicGroup": "group-a",
            }
        )
        governed_b, warnings_b, excluded_b = main.validate_features(
            {
                "monthlyRevenue": 10000,
                "fundingNeed": 50000,
                "creditScoreRange": "fair",
                "businessStage": "operating",
                "ownerDemographicGroup": "group-b",
            }
        )
        self.assertEqual(governed_a, governed_b)
        self.assertEqual(warnings_a, warnings_b)
        self.assertEqual(excluded_a, ["ownerDemographicGroup"])
        self.assertEqual(excluded_b, ["ownerDemographicGroup"])
        self.assertEqual(
            main.build_model_result(governed_a, None).prediction,
            main.build_model_result(governed_b, None).prediction,
        )

    def test_signed_artifact_loads_and_matches_offline_math(self) -> None:
        signing_key = "test-signing-key-that-is-long-enough"
        artifact = {
            "model_version": "test-v1",
            "model_type": "logistic_regression",
            "advisory_only": True,
            "feature_schema_version": "1.0.0",
            "transform_version": TRANSFORM_VERSION,
            "features": FEATURES,
            "weights": {
                "monthlyRevenue": 0.8,
                "fundingNeed": -0.3,
                "yearsOperating": 0.4,
                "creditScore": 0.6,
                "businessStage": 0.5,
            },
            "bias": -0.2,
            "dataset_sha256": "a" * 64,
            "metrics": {"auc": 0.8, "f1": 0.75},
            "fairness": {"maximum_positive_rate_gap": 0.05},
        }
        artifact["artifact_sha256"] = artifact_digest(artifact)
        artifact["signature"] = sign_artifact(artifact, signing_key)

        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "model.json"
            path.write_text(json.dumps(artifact), encoding="utf-8")
            model = load_model_artifact(
                path,
                expected_sha256=artifact["artifact_sha256"],
                signing_key=signing_key,
                required_schema_version="1.0.0",
            )

        features = {
            "monthlyRevenue": 25000,
            "fundingNeed": 40000,
            "creditScoreRange": "good",
            "businessStage": "growth",
            "yearsOperating": 3,
        }
        vector = feature_vector(features)
        manual = sigmoid(
            artifact["bias"]
            + sum(
                artifact["weights"][name] * value
                for name, value in zip(FEATURES, vector)
            )
        )
        self.assertTrue(math.isclose(model.predict(features), manual, rel_tol=1e-12))
        self.assertEqual(model.artifact_sha256, artifact["artifact_sha256"])

    def test_tampered_artifact_is_rejected(self) -> None:
        artifact = {
            "model_version": "test-v1",
            "model_type": "logistic_regression",
            "advisory_only": True,
            "feature_schema_version": "1.0.0",
            "transform_version": TRANSFORM_VERSION,
            "features": FEATURES,
            "weights": {name: 0.1 for name in FEATURES},
            "bias": 0.0,
        }
        artifact["artifact_sha256"] = artifact_digest(artifact)
        artifact["bias"] = 99.0
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "tampered.json"
            path.write_text(json.dumps(artifact), encoding="utf-8")
            with self.assertRaises(ArtifactValidationError):
                load_model_artifact(path, required_schema_version="1.0.0")


if __name__ == "__main__":
    unittest.main()
