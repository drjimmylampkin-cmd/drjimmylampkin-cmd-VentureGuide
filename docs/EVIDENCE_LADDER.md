# Evidence ladder

Capability and release claims use exactly one of these statuses:

1. `implemented_in_source` — the change is present at the named commit. No test or runtime claim is implied.
2. `locally_tested` — the named commands were reported as passing locally. This is self-reported evidence, not independent certification.
3. `ci_verified` — a successful GitHub Actions run checked out the exact 40-character candidate SHA and retained an identity artifact.
4. `staging_verified` — the CI-verified candidate was exercised in staging and has immutable run or artifact evidence.
5. `production_verified` — the same candidate was deployed and verified in production with immutable evidence and required approvals.

Statuses never roll up automatically. A missing run, skipped required job, zero-job startup failure, mutable branch reference, stale SHA, or unretained result is not a pass. Test counts reported outside GitHub remain local claims unless the corresponding exact-SHA run and artifact exist.

Final-state claims about the whole product or release are reserved for `production_verified`. Source implementation may be described as implemented; it must not be presented as higher-ladder evidence.

## Pull request evidence block

Every pull request must keep these fields current:

```text
Evidence status: implemented_in_source
Candidate SHA: <exact 40-character PR head SHA>
Local verification: Not run
CI run: Pending manual dispatch
Staging evidence: Not run
Production evidence: Not run
```

For `locally_tested`, name the command and result. For `ci_verified` and above, use the immutable GitHub Actions run URL. Staging and production evidence must likewise identify an immutable run, release, artifact, or the exact SHA.

The candidate workflow validates this block against GitHub's current PR head before it executes. Update the block after the last commit, then dispatch the workflow with the same SHA and PR number. A later commit invalidates earlier certification.

## Merge rule

A draft stays draft until the evidence required for its declared status exists. Branch protection should require the exact-SHA candidate workflow for changes that claim CI verification or higher. Deployment workflows consume retained evidence; they do not infer success from a PR description.
