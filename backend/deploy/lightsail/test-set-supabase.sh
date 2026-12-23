#!/usr/bin/env bash
# Exercises set-supabase.sh without a network, a server or a real key.
set -euo pipefail
script_dir=$(cd -- "$(dirname -- "$0")" && pwd)
scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
export APP_DIR="$scratch" ARGS="$scratch/args" PATH="$scratch/bin:$PATH"
mkdir "$scratch/bin"
cat > "$scratch/bin/curl" <<'MOCK'
#!/usr/bin/env bash
headers=$(cat); echo "$*" >> "$ARGS"
[[ "$headers" == *good_key* ]] || exit 22
case "${*: -1}" in *scheduled_work*) echo '[{"name":"x"}]' ;; *settings) echo "{\"external\":{\"email\":${EMAIL:-true}}}" ;; esac
MOCK
chmod +x "$scratch/bin/curl"
url=https://abcdefghijklmnopqrst.supabase.co
before=$'A=1\nSUPABASE_URL=https://old.supabase.co\nSUPABASE_SERVICE_ROLE_KEY=old\nB=two words=x'
printf '%s\n' "$before" > "$scratch/.env"
run() { printf '%s' "$1" | bash "$script_dir/set-supabase.sh" "${2:-$url}"; }
refused() { if run "$@"; then echo "Expected refusal: $*"; exit 1; fi; [[ "$(cat "$scratch/.env")" == "$before" ]]; }
refused ''
refused bad_key_0000000000000000
refused good_key_0000000000000000 https://evil.example.com
EMAIL=false refused good_key_0000000000000000
run good_key_0000000000000000
run good_key_1111111111111111   # a rotated key replaces, never duplicates
[[ "$(cat "$scratch/.env")" == $'A=1\nB=two words=x\n'"SUPABASE_URL=$url"$'\nSUPABASE_SERVICE_ROLE_KEY=good_key_1111111111111111' ]]
[[ "$(cat "$scratch/.env.before-abcdefghijklmnopqrst")" == "$before" ]]
if grep -q good_key "$ARGS"; then echo 'Key visible in process arguments'; exit 1; fi
echo 'Supabase settings checks passed'
