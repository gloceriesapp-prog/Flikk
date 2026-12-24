#!/usr/bin/env bash
# Stop hook: before Claude may finish, run typecheck + lint + tests for every
# app changed on this branch (committed vs origin/main, plus uncommitted).
# Exit 2 sends the failure back to Claude. CI (ci-gate) is still the real gate.
# Skip locally with CLAUDE_SKIP_VERIFY=1.
set -uo pipefail
input=$(cat)
[ "$(printf '%s' "$input" | jq -r '.stop_hook_active // false')" = "true" ] && exit 0
[ "${CLAUDE_SKIP_VERIFY:-0}" = "1" ] && exit 0
root=$(git rev-parse --show-toplevel 2>/dev/null) || exit 0
cd "$root"
base=$(git merge-base HEAD origin/main 2>/dev/null || echo HEAD)
changed=$( { git diff --name-only "$base"; git diff --name-only; git ls-files --others --exclude-standard; } | sort -u)
# Docs and Maestro flows don't change what typecheck, lint or unit tests see.
changed=$(printf '%s\n' "$changed" | grep -vE '(\.md$|/\.maestro/)' || true)
[ -z "$changed" ] && exit 0

failed=""
run() { # run <dir> <label> <command...>
  local dir=$1 label=$2; shift 2
  if [ ! -d "$dir/node_modules" ] && [ ! -d "$root/node_modules" ]; then
    echo "verify: skipped $label (no node_modules in $dir; install dependencies to enable)" >&2; return
  fi
  if ! (cd "$dir" && "$@") > /tmp/verify-$$.log 2>&1; then
    failed="$failed\n--- $label failed: $* (in $dir) ---\n$(tail -40 /tmp/verify-$$.log)"
  fi
}
has() { printf '%s\n' "$changed" | grep -q "^$1"; }

if has backend/; then
  run backend backend-migrations node scripts/migrations.mjs
  run backend backend-tsc pnpm exec tsc --noEmit -p tsconfig.json
  run backend backend-lint pnpm run lint
  run backend backend-test pnpm test
fi
if has apps/customer/; then
  run apps/customer customer-tsc npm run typecheck
  run apps/customer customer-lint npm run lint
  run apps/customer customer-test npm test -- --runInBand --watchman=false
fi
for app in partner rider; do
  if has "apps/$app/"; then
    run "apps/$app" "$app-tsc" npx tsc --noEmit
    run "apps/$app" "$app-lint" npx eslint .
  fi
done
has apps/rider/ && run apps/rider rider-test npm test
for app in admin landing catalogue partner-dashboard; do
  if has "apps/$app/"; then
    run "apps/$app" "$app-typegen" npx next typegen
    run "apps/$app" "$app-tsc" npx tsc --noEmit
    run "apps/$app" "$app-lint" npx eslint src
  fi
done
rm -f /tmp/verify-$$.log

if [ -n "$failed" ]; then
  printf "Checks failed. Fix them before finishing (or explain why they can't pass):%b\n" "$failed" >&2
  exit 2
fi
exit 0
