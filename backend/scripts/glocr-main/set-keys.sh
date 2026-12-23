#!/usr/bin/env bash
# Puts the glocr-main Supabase keys everywhere production reads them:
#   GitHub secret (the next backend deploy writes it to the server),
#   Vercel gloceries-admin (admin panel) and flikk-rqfh (catalogue editor).
# Run it yourself: it asks for the two keys (typing stays hidden), checks both
# against the project before changing anything, and never prints or saves them.
# Safe to run again, e.g. after rotating a key.
set -euo pipefail
URL=https://xzaldrqsrvwmxntgrvgc.supabase.co
REPO=gloceriesapp-prog/Flikk
SCOPE=gloceries
# Away from any linked project folder, so only --project decides the target.
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT; cd "$work"
vercel() { npx --yes vercel@69.8.0 "$@"; }

ask() { local v; IFS= read -rsp "$1: " v </dev/tty; echo >&2; printf '%s' "${v//[[:space:]]/}"; }
get() { # $1 key, $2 path; headers go over stdin, not the process list
  { printf 'header = "apikey: %s"\n' "$1"
    [[ "$1" != eyJ* ]] || printf 'header = "Authorization: Bearer %s"\n' "$1"
  } | curl -fsS --retry 2 --max-time 20 -K - "$URL$2" 2>/dev/null || true
}

echo 'Supabase -> glocr-main -> Settings -> API Keys'
PUBLIC=${PUBLIC_KEY_FOR_TEST:-$(ask 'Paste the PUBLISHABLE key, then Enter')}
SECRET=${SECRET_KEY_FOR_TEST:-$(ask 'Paste the SECRET key, then Enter')}
# scheduled_work is closed to the public key: only the secret one gets a row.
[[ "$(get "$SECRET" '/rest/v1/scheduled_work?select=name&limit=1')" == *'"name"'* ]] || { echo 'The SECRET key was refused by glocr-main. Nothing changed.'; exit 1; }
[[ "$(get "$PUBLIC" /auth/v1/settings)" == *'"external"'* ]] || { echo 'The PUBLISHABLE key was refused by glocr-main. Nothing changed.'; exit 1; }
# The public key is shipped to browsers: refuse a swapped paste.
[[ "$(get "$PUBLIC" '/rest/v1/scheduled_work?select=name&limit=1')" != *'"name"'* ]] || { echo 'You pasted a SECRET key as the publishable one. Nothing changed.'; exit 1; }
echo 'Both keys work.'

gh auth status >/dev/null 2>&1 || { echo 'Run: gh auth login, then start again. Nothing changed.'; exit 1; }
vercel whoami >/dev/null 2>&1 </dev/null || vercel login

put() { # project, environments, name, kind, value
  printf '%s' "$5" | vercel env add "$3" --environment "$2" --project "$1" --scope "$SCOPE" --force --yes --type "$4" >/dev/null 2>"$work/err" ||
    { echo "Vercel refused $3 for $1:"; cat "$work/err"; exit 1; }
  echo "Set $3 on $1 ($2)"
}
put gloceries-admin production,preview NEXT_PUBLIC_SUPABASE_URL config "$URL"
put gloceries-admin production,preview NEXT_PUBLIC_SUPABASE_ANON_KEY config "$PUBLIC"
put gloceries-admin production SUPABASE_SERVICE_ROLE_KEY secret "$SECRET"
put gloceries-admin preview SUPABASE_SERVICE_ROLE_KEY secret "$SECRET"
put flikk-rqfh production,preview NEXT_PUBLIC_SUPABASE_URL config "$URL"
put flikk-rqfh production,preview SUPABASE_SERVICE_ROLE_KEY secret "$SECRET"
printf '%s' "$SECRET" | gh secret set BACKEND_SUPABASE_SERVICE_ROLE_KEY --repo "$REPO"
echo 'Set BACKEND_SUPABASE_SERVICE_ROLE_KEY on GitHub'
echo; echo 'KEYS DONE. Go back to Claude and say: done'
