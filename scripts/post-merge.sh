#!/bin/bash
# Post-merge git hook: install deps and (when configured) sync schema.
# Skips schema sync gracefully if DATABASE_URL is unset so contributors
# without a local Postgres aren't blocked.

set -euo pipefail

npm install --ignore-scripts

if [ -z "${DATABASE_URL:-}" ]; then
  echo "[post-merge] DATABASE_URL is not set; skipping 'npm run db:push'."
  echo "[post-merge] Set DATABASE_URL and re-run 'npm run db:push' when ready."
  exit 0
fi

npm run db:push
