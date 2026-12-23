#!/usr/bin/env bash
# Copies the storage files (artwork, icons, shop and rider documents) from
# gloceries-mumbai to glocr-main, then points the few saved picture links that
# still name the old project at the new one. Run it once the old project is no
# longer restricted. Safe to repeat; the old project is only read.
#
#   bash backend/scripts/glocr-main/copy-files.sh
#
# It asks for each project's service key (Settings -> API Keys), hidden and
# never saved.
set -euo pipefail
OLD=https://cdnfpaolzkpqetmmpyzh.supabase.co
NEW=https://xzaldrqsrvwmxntgrvgc.supabase.co
HERE="$(cd "$(dirname "$0")" && pwd)"

echo "FROM (only read):  gloceries-mumbai  $OLD"
echo "TO   (written):    glocr-main        $NEW"
code=$(curl -s -o /dev/null -w '%{http_code}' "$OLD/storage/v1/object/public/icons/none")
[ "$code" != 402 ] || { echo "gloceries-mumbai is still restricted by Supabase, so its files cannot be read yet."; exit 1; }
read -rsp "Service key of gloceries-mumbai (hidden): " OLD_SERVICE_KEY; echo
read -rsp "Service key of glocr-main (hidden): " NEW_SERVICE_KEY; echo
export OLD_SERVICE_KEY NEW_SERVICE_KEY OLD_SUPABASE_URL="$OLD" NEW_SUPABASE_URL="$NEW"
node "$HERE/../mumbai/2-copy-storage.mjs"
node "$HERE/fix-links.mjs"
