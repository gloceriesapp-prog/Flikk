#!/usr/bin/env bash
# PreToolUse (Bash): refuse commits and pushes while the checkout is on main.
# Work happens on a task branch in its own worktree (docs/WORKFLOW.md).
set -euo pipefail
input=$(cat)
cmd=$(printf '%s' "$input" | jq -r '.tool_input.command // empty')
# `git -C <dir> commit` acts on another checkout, so note that directory.
target=$(printf '%s\n' "$cmd" | sed -nE "s/.*git[[:space:]]+-C[[:space:]]+(\"([^\"]*)\"|'([^']*)'|([^[:space:]]+))[[:space:]]+(commit|push|merge|rebase)([[:space:]].*)?$/\2\3\4/p" | head -n 1)
case "$cmd" in
  *"git commit"*|*"git push"*|*"git merge"*|*"git rebase"*) ;;
  *) [ -n "$target" ] || exit 0 ;;
esac
dir=$(printf '%s' "$input" | jq -r '.cwd // empty')
if [ -n "$target" ]; then
  target=${target/#\~/$HOME}
  case "$target" in
    /*) dir=$target ;;
    *) dir=${dir:-.}/$target ;;
  esac
fi
branch=$(git -C "${dir:-.}" rev-parse --abbrev-ref HEAD 2>/dev/null || true)
if [ "$branch" = "main" ] || [ "$branch" = "master" ]; then
  echo "Blocked: you are on '$branch'. Create a task branch first: git worktree add ../gl-<task> -b feat/<task> origin/main" >&2
  exit 2
fi
exit 0
