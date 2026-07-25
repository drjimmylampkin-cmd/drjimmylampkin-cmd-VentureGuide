# VentureGuide ML model governance

## Policy boundary

VentureGuide ML output is advisory educational guidance. It must not approve, deny, price, rank, or exclude a person from credit, financing, insurance, employment, housing, government benefits, or another consequential opportunity.

The service returns `advisory_only: true`, records the model artifact digest, and fails readiness if production ML is enabled without a valid governed artifact.

## Artifact contract

A deployable artifact contains:

- model version
- model type
- feature schema version
- transform version
- ordered feature names
- weights and bias
- dataset SHA-256
- evaluation metrics
- fairness metrics
- promotion recommendation
- artifact SHA-256
- optional HMAC signature

Training and serving import the same feature-transform implementation. Offline/online parity tests are mandatory.

## Data requirements

Datasets must be:

- lawfully obtained and documented;
- versioned and immutable after evaluation;
- hashed and linked to the artifact;
- separated into training and evaluation samples;
- reviewed for target leakage, representativeness, duplicate entities, stale outcomes, and prohibited attributes;
- retained only as long as the documented purpose requires.

Sensitive demographic attributes may be used only for audit metrics and must not enter scoring features.

## Minimum evaluation

A promotion candidate requires:

- at least 100 independent evaluation rows;
- AUC at least 0.75;
- F1 at least 0.70;
- Brier score at most 0.20;
- minimum group sample size of 30 for disparity comparisons;
- positive-rate gap at most 0.10;
- true-positive-rate gap at most 0.10;
- false-positive-rate gap at most 0.10;
- maximum calibration gap at most 0.10;
- no unresolved high-severity data-quality or privacy finding.

Thresholds are initial controls, not evidence that a model is legally appropriate for consequential use.

## Promotion process

1. Train a signed candidate artifact.
2. Register it as `candidate` in `ml_model_versions`.
3. Store an evaluation record and fairness metrics.
4. Run shadow traffic for the approved observation period.
5. Review drift, fallback, error, calibration, and group metrics.
6. Obtain approval from a model approver who did not author the model.
7. Record rationale, criteria snapshot, and rollback champion.
8. Retire the existing champion and promote the candidate in one transaction.
9. Deploy the artifact digest and verify `/ready` and `/predict` report the same digest.
10. Continue monitoring and preserve the prior champion for immediate rollback.

## Rollback triggers

Rollback is required for:

- artifact signature or digest mismatch;
- offline/online parity failure;
- audit persistence failure when audit is required;
- sustained error or fallback increase;
- material feature or outcome drift;
- fairness threshold breach;
- unexplained calibration degradation;
- incorrect or harmful user guidance;
- inability to explain the served model version.

## Human feedback

Feedback is linked to the prediction request ID and stores reviewer, outcome, acceptance, notes, and metadata. Feedback is not automatically used for training. A governed dataset release must review, label, and version accepted feedback before training.

## Privacy and retention

- Store governed features separately from prediction metadata.
- Store only approved feature values; excluded sensitive feature names may be logged, but not their values.
- Limit reviewer notes to relevant factual information.
- Apply role-based access and organization scoping.
- Delete or anonymize records according to the data-retention policy and legal hold requirements.

## Change control

Changes to feature definitions, transformations, labels, thresholds, fairness groups, or promotion criteria require:

- version increments;
- updated tests;
- documented rationale;
- compatibility review;
- new evaluation evidence;
- a separate promotion decision.
