#!/usr/bin/env bash
# PreToolUse (Bash): refuse commits and pushes while the checkout is on main.
# Work happens on a task branch in its own worktree (docs/WORKFLOW.md).
set -euo pipefail
input=$(cat)
cmd=$(printf '%s' "$input" | jq -r '.tool_input.command // empty')
case "$cmd" in
  *"git commit"*|*"git push"*|*"git merge"*|*"git rebase"*) ;;
  *) exit 0 ;;
esac
dir=$(printf '%s' "$input" | jq -r '.cwd // empty')
branch=$(git -C "${dir:-.}" rev-parse --abbrev-ref HEAD 2>/dev/null || true)
if [ "$branch" = "main" ] || [ "$branch" = "master" ]; then
  echo "Blocked: you are on '$branch'. Create a task branch first: git worktree add ../gl-<task> -b feat/<task> origin/main" >&2
  exit 2
fi
exit 0
