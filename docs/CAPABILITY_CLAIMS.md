# Capability Claims Policy

Public claims must describe evidence that the current product can produce, not a future architecture or an internal route name.

| Capability | Supported claim | Unsupported until evidence exists | Evidence needed to upgrade the claim |
| --- | --- | --- | --- |
| Formation | Guided filing preparation; user-reviewed submission through official channels | Automated filing | Enabled jurisdiction integration plus durable external submission ID, receipt/status reconciliation, and failure handling |
| Compliance | Generalized 50-state planning guidance | Authoritative or guaranteed 50-state compliance | Maintained jurisdiction dataset with official source URLs, freshness dates, local coverage, and legal review |
| Business-plan scoring | Deterministic preparation-completeness rubric | Investor-readiness validation or prediction | Validated outcome definition, representative evaluation data, published limitations, calibration, and monitoring |
| ML service | Advisory heuristic or governed conditional service | Production ML | Approved signed model artifact, reproducible evaluation in the deployed environment, promotion record, monitoring, and rollback evidence |

## Writing rules

- Use “prepare,” “guide,” or “plan” for formation workflows unless a live provider returns external submission evidence.
- State that compliance information must be verified with official state and local authorities.
- Name deterministic scores for what they measure: detail and completeness.
- Service health means availability only; it does not prove model validity or production readiness.
- Infrastructure, endpoints, configuration, or a successful demo are not evidence that a capability is authoritative or fully automated.

The regression test in `tests/capability-claims.test.ts` scans public product surfaces for prohibited overclaims. Update this policy and the test only when the evidence requirement in the table has been met and reviewed.
