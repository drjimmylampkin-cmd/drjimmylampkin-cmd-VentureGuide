#!/usr/bin/env bash
set -euo pipefail

BRANCH="${1:-main}"
REPOSITORY="${GITHUB_REPOSITORY:-}"
ENVIRONMENT="${PRODUCTION_ENVIRONMENT:-production}"

if ! command -v gh >/dev/null 2>&1; then
  echo "GitHub CLI is required." >&2
  exit 1
fi
if [[ -z "$REPOSITORY" ]]; then
  REPOSITORY="$(gh repo view --json nameWithOwner --jq .nameWithOwner)"
fi

OWNER="${REPOSITORY%%/*}"
REPO="${REPOSITORY##*/}"

required_contexts='[
  "Build, test, secure",
  "CodeQL JavaScript and TypeScript",
  "Dependency review"
]'

read -r -d '' protection_payload <<JSON || true
{
  "required_status_checks": {
    "strict": true,
    "contexts": ${required_contexts}
  },
  "enforce_admins": true,
  "required_pull_request_reviews": {
    "dismiss_stale_reviews": true,
    "require_code_owner_reviews": true,
    "required_approving_review_count": 1,
    "require_last_push_approval": true
  },
  "restrictions": null,
  "required_linear_history": true,
  "allow_force_pushes": false,
  "allow_deletions": false,
  "block_creations": false,
  "required_conversation_resolution": true,
  "lock_branch": false,
  "allow_fork_syncing": false
}
JSON

echo "Applying branch protection to ${REPOSITORY}:${BRANCH}"
printf '%s' "$protection_payload" | gh api \
  --method PUT \
  -H "Accept: application/vnd.github+json" \
  -H "X-GitHub-Api-Version: 2022-11-28" \
  "/repos/${OWNER}/${REPO}/branches/${BRANCH}/protection" \
  --input -

# Require signed commits where supported.
gh api \
  --method POST \
  -H "Accept: application/vnd.github+json" \
  -H "X-GitHub-Api-Version: 2022-11-28" \
  "/repos/${OWNER}/${REPO}/branches/${BRANCH}/protection/required_signatures" \
  >/dev/null

# Enable repository security features when the account plan permits them.
gh api \
  --method PATCH \
  -H "Accept: application/vnd.github+json" \
  -H "X-GitHub-Api-Version: 2022-11-28" \
  "/repos/${OWNER}/${REPO}" \
  --input - <<'JSON' || true
{
  "allow_auto_merge": false,
  "allow_update_branch": true,
  "delete_branch_on_merge": true,
  "security_and_analysis": {
    "advanced_security": { "status": "enabled" },
    "secret_scanning": { "status": "enabled" },
    "secret_scanning_push_protection": { "status": "enabled" }
  }
}
JSON

# Create the production Environment if it does not exist.
gh api \
  --method PUT \
  -H "Accept: application/vnd.github+json" \
  -H "X-GitHub-Api-Version: 2022-11-28" \
  "/repos/${OWNER}/${REPO}/environments/${ENVIRONMENT}" \
  --input - <<'JSON'
{
  "wait_timer": 0,
  "prevent_self_review": true,
  "deployment_branch_policy": {
    "protected_branches": true,
    "custom_branch_policies": false
  }
}
JSON

cat <<EOF
Branch and Environment baseline applied.

Manual verification still required:
1. Confirm all required contexts have completed successfully at least once.
2. Add one or more production Environment reviewers in repository settings.
3. Restrict allowed Actions to approved publishers and immutable SHAs.
4. Confirm secret scanning and push protection are active for the repository plan.
5. Confirm direct pushes, force pushes, and branch deletion are rejected.
EOF
