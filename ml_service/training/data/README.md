# Versioned training datasets

Training data is intentionally not committed to the application repository. Store immutable, access-controlled dataset versions in the approved data platform and materialize a local CSV only for a training run.

Required columns:

```text
monthlyRevenue,fundingNeed,yearsOperating,creditScore,businessStage,ownerDemographicGroup,approved
```

Rules:

- `approved` must be `0` or `1` and represent an outcome reviewed under an approved labeling policy.
- `ownerDemographicGroup` is optional, audit-only, and excluded from model features.
- Every training artifact records the SHA-256 hash of the exact dataset file.
- Dataset versions must be append-only and linked to a data dictionary, consent basis, retention period, and deletion process.
- Do not include names, email addresses, government identifiers, payment data, or free-form notes.

Example training command:

```bash
python ml_service/training/train.py \
  --dataset /secure-data/funding-readiness/v2026-07-01.csv \
  --output ml_service/artifacts/funding-readiness-v1.json \
  --version funding-readiness-v1
```

A candidate may be promoted only after the registry criteria are met, drift and fairness reviews pass, a rollback artifact exists, and a human approver records the decision.
