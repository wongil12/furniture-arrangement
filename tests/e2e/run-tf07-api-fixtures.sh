#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$repo_root"

# These are the approved API boundary fixtures that cover the server-side
# portions of F1-F5.  This uses the already-installed local Vitest binary and
# intentionally does not invoke pnpm, which currently attempts an out-of-scope
# install/lockfile reconciliation in a non-interactive session.
exec apps/api/node_modules/.bin/vitest run \
  apps/api/src/modules/drafts/routes.test.ts \
  apps/api/src/feedback/feedback.test.ts \
  apps/api/src/safety/safety.test.ts \
  --reporter=dot
