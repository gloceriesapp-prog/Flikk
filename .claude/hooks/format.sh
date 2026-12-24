#!/usr/bin/env bash
# PostToolUse (Write|Edit): run prettier on the edited file, but only when the
# file is new or was already prettier-formatted at HEAD. Most existing files
# are not formatted yet, and reformatting them would bury the real change
# (docs/WORKFLOW.md: don't restyle files you aren't changing).
set -uo pipefail
input=$(cat)
file=$(printf '%s' "$input" | jq -r '.tool_input.file_path // empty')
[ -n "$file" ] && [ -f "$file" ] || exit 0
case "$file" in
  *.ts|*.tsx|*.js|*.jsx|*.mjs|*.cjs|*.json|*.css|*.md|*.yml|*.yaml) ;;
  *) exit 0 ;;
esac
case "$file" in
  */node_modules/*|*/dist/*|*/build/*|*/.next/*|*/.expo/*|*package-lock.json|*pnpm-lock.yaml|*/migrations/manifest.json) exit 0 ;;
esac
root=$(git -C "$(dirname "$file")" rev-parse --show-toplevel 2>/dev/null) || exit 0
command -v npx >/dev/null || exit 0
rel=${file#"$root"/}
if git -C "$root" cat-file -e "HEAD:$rel" 2>/dev/null; then
  git -C "$root" show "HEAD:$rel" | (cd "$root" && npx --no-install prettier --stdin-filepath "$rel" --check >/dev/null 2>&1) || exit 0
fi
(cd "$root" && npx --no-install prettier --write "$rel" >/dev/null 2>&1) || true
exit 0
