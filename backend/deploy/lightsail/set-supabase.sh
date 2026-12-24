#!/usr/bin/env bash
# Writes the Supabase project into the host's .env, before deploy.sh restarts
# the containers. The secret key arrives on stdin, never as an argument.
#   printf '%s' "$KEY" | bash set-supabase.sh https://<ref>.supabase.co
# The project is asked first: a wrong key, a paused/restricted project or a
# project without email sign-in (login needs it) stops the deploy with the old
# settings still in place. The replaced .env is kept once as .env.before-<ref>.
set -euo pipefail
umask 077
ENV_FILE="${APP_DIR:-/opt/gloceries}/.env"
URL=${1:?usage: set-supabase.sh https://<ref>.supabase.co}
[[ "$URL" =~ ^https://([a-z]{20})\.supabase\.co$ ]] || { echo 'Invalid Supabase URL'; exit 2; }
REF=${BASH_REMATCH[1]}
[[ -s "$ENV_FILE" ]] || { echo 'Production environment missing'; exit 2; }
IFS= read -r KEY || true
KEY=${KEY//[[:space:]]/}
[[ "$KEY" =~ ^[A-Za-z0-9._-]{20,}$ ]] || { echo 'BACKEND_SUPABASE_SERVICE_ROLE_KEY is not a Supabase key'; exit 1; }

get() { # curl reads the headers from stdin, so the key is not in the process list
  { printf 'header = "apikey: %s"\n' "$KEY"
    [[ "$KEY" != eyJ* ]] || printf 'header = "Authorization: Bearer %s"\n' "$KEY"
  } | curl -fsS --retry 2 --max-time 20 -K - "$URL$1"
}
# scheduled_work is closed to the public key, so an answer proves the secret one.
[[ "$(get '/rest/v1/scheduled_work?select=name&limit=1' || true)" == *'"name"'* ]] || { echo "$REF refused the key, or is not available. Nothing changed."; exit 1; }
[[ "$(get /auth/v1/settings || true)" =~ \"email\":[[:space:]]*true ]] || { echo "$REF has email sign-in switched off (Authentication -> Sign In / Providers). Nothing changed."; exit 1; }

grep -qF "SUPABASE_URL=$URL" "$ENV_FILE" || cp -p "$ENV_FILE" "$ENV_FILE.before-$REF"
{ grep -vE '^(SUPABASE_URL|SUPABASE_SERVICE_ROLE_KEY)=' "$ENV_FILE" || true
  printf 'SUPABASE_URL=%s\nSUPABASE_SERVICE_ROLE_KEY=%s\n' "$URL" "$KEY"
} > "$ENV_FILE.next"
mv "$ENV_FILE.next" "$ENV_FILE"
echo "Supabase project: $REF"
