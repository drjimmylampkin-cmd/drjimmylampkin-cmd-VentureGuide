# Main branch protection

The repository contains a repeatable protection script at `scripts/configure-branch-protection.sh` and ownership rules in `.github/CODEOWNERS`.

## Apply protection

Run from an authenticated administrator workstation after the `Build, test, secure` check has appeared at least once:

```bash
chmod +x scripts/configure-branch-protection.sh
GITHUB_REPOSITORY=drjimmylampkin-cmd/drjimmylampkin-cmd-VentureGuide \
  scripts/configure-branch-protection.sh main
```

The script requires:

- a passing `Build, test, secure` status check;
- the branch to be current before merge;
- one approving review;
- Code Owner approval;
- approval after the latest push;
- resolved review conversations;
- linear history;
- signed commits;
- enforcement for administrators;
- disabled force pushes and branch deletion.

## Important activation order

1. Restore GitHub Actions authorization for the private repository.
2. Run the CI workflow and confirm the `Build, test, secure` check is created.
3. Apply the protection script.
4. Open a small verification pull request and confirm GitHub blocks merge until the check and approval requirements pass.

Do not configure a required check name before that check exists, because a typo or stale context can make `main` impossible to merge through.

## Verification

The script prints the effective branch-protection response after applying it. Also review **Settings → Branches → Branch protection rules** and confirm direct pushes to `main` are rejected.
