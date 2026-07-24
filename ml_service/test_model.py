import tempfile
import unittest
from pathlib import Path

import main


class ModelGovernanceTests(unittest.TestCase):
    def test_champion_and_challenger_are_deterministic(self) -> None:
        features = {
            "monthlyRevenue": 25000,
            "fundingNeed": 40000,
            "creditScoreRange": "good",
            "businessStage": "growth",
            "yearsOperating": 3,
        }
        champion = main.build_result(features, "heuristic-shadow-v1")
        challenger = main.build_result(features, "heuristic-challenger-v2")
        self.assertGreaterEqual(challenger.prediction, champion.prediction)
        self.assertEqual(champion, main.build_result(features, "heuristic-shadow-v1"))

    def test_sensitive_feature_is_excluded_from_scoring(self) -> None:
        base = {
            "monthlyRevenue": 10000,
            "fundingNeed": 50000,
            "creditScoreRange": "fair",
            "businessStage": "operating",
        }
        first = main.build_result({**base, "ownerDemographicGroup": "group-a"}, "heuristic-shadow-v1")
        second = main.build_result({**base, "ownerDemographicGroup": "group-b"}, "heuristic-shadow-v1")
        self.assertEqual(first.prediction, second.prediction)

    def test_audit_writer_creates_jsonl_record(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "audit.jsonl"
            main.append_jsonl(path, {"request_id": "test", "ok": True})
            self.assertIn('"request_id": "test"', path.read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
