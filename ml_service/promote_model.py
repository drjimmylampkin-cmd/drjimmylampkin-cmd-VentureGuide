#!/usr/bin/env python3
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
from typing import Any, Dict

import psycopg

from model_runtime import load_model_artifact


def criteria_pass(artifact: Dict[str, Any]) -> bool:
    metrics = artifact.get("metrics") or {}
    fairness = artifact.get("fairness") or {}
    return (
        int(artifact.get("evaluation_rows") or 0) >= 100
        and float(metrics.get("auc") or 0) >= 0.75
        and float(metrics.get("f1") or 0) >= 0.70
        and float(metrics.get("brier_score") or 1) <= 0.20
        and float(fairness.get("maximum_positive_rate_gap") or 1) <= 0.10
        and float(fairness.get("maximum_true_positive_rate_gap") or 1) <= 0.10
        and float(fairness.get("maximum_false_positive_rate_gap") or 1) <= 0.10
        and float(fairness.get("maximum_calibration_gap") or 1) <= 0.10
        and bool((artifact.get("promotion_recommendation") or {}).get("eligible"))
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="Promote or roll back a governed VentureGuide model")
    parser.add_argument("--artifact", type=Path)
    parser.add_argument("--approver-user-id", required=True)
    parser.add_argument("--rationale", required=True)
    parser.add_argument("--rollback-to-version")
    parser.add_argument("--confirm", choices=["PROMOTE", "ROLLBACK"], required=True)
    args = parser.parse_args()

    database_url = os.environ.get("DATABASE_URL", "").strip()
    signing_key = os.environ.get("MODEL_ARTIFACT_SIGNING_KEY", "").strip() or None
    expected_sha = os.environ.get("MODEL_ARTIFACT_SHA256", "").strip() or None
    if not database_url:
        raise SystemExit("DATABASE_URL is required")
    if len(args.rationale.strip()) < 20:
        raise SystemExit("A specific rationale of at least 20 characters is required")

    with psycopg.connect(database_url, autocommit=False) as connection:
        with connection.cursor() as cursor:
            cursor.execute("SELECT pg_advisory_xact_lock(hashtext('ventureguide.ml.promotion'))")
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
            model_id = cursor.fetchone()[0]

            cursor.execute(
                "SELECT id, version FROM ml_model_versions WHERE model_id = %s AND stage = 'champion' LIMIT 1",
                (model_id,),
            )
            current = cursor.fetchone()

            if args.confirm == "ROLLBACK":
                if not args.rollback_to_version:
                    raise SystemExit("--rollback-to-version is required")
                cursor.execute(
                    """
                    SELECT id, version, promotion_criteria
                    FROM ml_model_versions
                    WHERE model_id = %s AND version = %s AND stage IN ('retired', 'challenger', 'candidate')
                    LIMIT 1
                    """,
                    (model_id, args.rollback_to_version),
                )
                target = cursor.fetchone()
                if not target:
                    raise SystemExit("Rollback target is not registered")
                if current:
                    cursor.execute(
                        "UPDATE ml_model_versions SET stage = 'retired', retired_at = now() WHERE id = %s",
                        (current[0],),
                    )
                cursor.execute(
                    "UPDATE ml_model_versions SET stage = 'champion', retired_at = NULL WHERE id = %s",
                    (target[0],),
                )
                cursor.execute(
                    """
                    INSERT INTO ml_promotion_decisions (
                      model_version_id, from_stage, to_stage, approved,
                      approver_user_id, rationale, criteria_snapshot,
                      rollback_version_id
                    ) VALUES (%s, 'retired', 'champion', true, %s, %s, %s::jsonb, %s)
                    """,
                    (
                        target[0],
                        args.approver_user_id,
                        args.rationale,
                        json.dumps(target[2] or {}),
                        current[0] if current else None,
                    ),
                )
                connection.commit()
                print(json.dumps({"ok": True, "action": "rollback", "champion": target[1]}))
                return

            if not args.artifact:
                raise SystemExit("--artifact is required for promotion")
            artifact = json.loads(args.artifact.read_text(encoding="utf-8"))
            model = load_model_artifact(
                args.artifact,
                expected_sha256=expected_sha,
                signing_key=signing_key,
                required_schema_version="1.0.0",
            )
            if not model.advisory_only:
                raise SystemExit("Only advisory-only artifacts may be promoted")
            if not criteria_pass(artifact):
                raise SystemExit("Artifact does not satisfy promotion criteria")

            cursor.execute(
                """
                INSERT INTO ml_model_versions (
                  model_id, version, stage, artifact_uri, artifact_sha256,
                  artifact_signature, feature_schema_version, transform_version,
                  dataset_sha256, metrics, fairness_metrics, promotion_criteria,
                  trained_at
                ) VALUES (
                  %s, %s, 'candidate', %s, %s, %s, %s, %s, %s,
                  %s::jsonb, %s::jsonb, %s::jsonb, %s
                )
                ON CONFLICT (model_id, version)
                DO UPDATE SET
                  artifact_uri = EXCLUDED.artifact_uri,
                  artifact_sha256 = EXCLUDED.artifact_sha256,
                  artifact_signature = EXCLUDED.artifact_signature,
                  metrics = EXCLUDED.metrics,
                  fairness_metrics = EXCLUDED.fairness_metrics,
                  promotion_criteria = EXCLUDED.promotion_criteria
                RETURNING id
                """,
                (
                    model_id,
                    model.model_version,
                    str(args.artifact),
                    model.artifact_sha256,
                    artifact.get("signature"),
                    model.feature_schema_version,
                    model.transform_version,
                    model.dataset_sha256,
                    json.dumps(model.metrics),
                    json.dumps(model.fairness),
                    json.dumps(artifact.get("promotion_recommendation") or {}),
                    artifact.get("trained_at"),
                ),
            )
            target_id = cursor.fetchone()[0]

            cursor.execute(
                """
                INSERT INTO ml_evaluations (
                  model_version_id, evaluation_type, dataset_sha256,
                  sample_size, metrics, fairness_metrics, passed,
                  evaluated_by, metadata
                ) VALUES (%s, 'holdout', %s, %s, %s::jsonb, %s::jsonb, true, %s, %s::jsonb)
                """,
                (
                    target_id,
                    model.dataset_sha256,
                    int(artifact.get("evaluation_rows") or 0),
                    json.dumps(model.metrics),
                    json.dumps(model.fairness),
                    args.approver_user_id,
                    json.dumps({"artifact_sha256": model.artifact_sha256}),
                ),
            )
            if current and current[0] != target_id:
                cursor.execute(
                    "UPDATE ml_model_versions SET stage = 'retired', retired_at = now() WHERE id = %s",
                    (current[0],),
                )
            cursor.execute(
                "UPDATE ml_model_versions SET stage = 'champion', retired_at = NULL WHERE id = %s",
                (target_id,),
            )
            cursor.execute(
                """
                INSERT INTO ml_promotion_decisions (
                  model_version_id, from_stage, to_stage, approved,
                  approver_user_id, rationale, criteria_snapshot,
                  rollback_version_id
                ) VALUES (%s, 'candidate', 'champion', true, %s, %s, %s::jsonb, %s)
                """,
                (
                    target_id,
                    args.approver_user_id,
                    args.rationale,
                    json.dumps({"metrics": model.metrics, "fairness": model.fairness}),
                    current[0] if current else None,
                ),
            )
            connection.commit()
            print(
                json.dumps(
                    {
                        "ok": True,
                        "action": "promote",
                        "champion": model.model_version,
                        "artifact_sha256": model.artifact_sha256,
                        "rollbackVersion": current[1] if current else None,
                    }
                )
            )


if __name__ == "__main__":
    main()
