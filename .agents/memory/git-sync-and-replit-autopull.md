---
name: Replit Git-pane sync during agent work
description: The workspace Git sync (pull --rebase) can run concurrently with agent git operations and silently drop local commits in conflicts.
---

# Replit Git-pane sync races agent git work

The workspace Git sync runs `git pull --rebase origin main` and can fire while
the agent is mid-operation. Observed behavior: it resolved rebase conflicts by
keeping the remote side wholesale, dropped the local picks as "empty",
finished the rebase, and pushed — all between two agent tool calls.

**How to apply:**
- Never assume git state is stable across tool calls; re-check `git status`
  before each mutating git step.
- When state shifts inexplicably, read `git reflog` first — it names the
  actor (`pull --rebase origin main (pick)` entries = the pane sync).
- Recovery: platform checkpoints and the `gitsafe-backup` remote retain the
  pre-sync tip; repoint a backup branch there instead of redoing work.
- After such a sync, audit for functionality the remote side silently
  reverted (fixes living only in local commits) and re-apply forward.

**Shell-guard lesson:** in safety chains, never mix `;` into `&&` sequences —
everything after the `;` runs even when a guard step fails. Use `set -e` or
pure `&&` chains for stop-on-failure semantics.
