#!/usr/bin/env bash
# Runs every flow 3 times against STAGING and keeps reports.
# Usage: TEST_PHONE=XXXXXXXXXX TEST_OTP=XXXXXX scripts/run-all.sh
set -euo pipefail
: "${TEST_PHONE:?set TEST_PHONE (a LOGIN_TEST_OTPS number on staging)}"
: "${TEST_OTP:?set TEST_OTP}"
for run in 1 2 3; do
  maestro test . -e TEST_PHONE="$TEST_PHONE" -e TEST_OTP="$TEST_OTP" \
    --format junit --output "qa/run-$run.xml" --test-output-dir "qa/run-$run" || true
done
echo "Reports: qa/run-1.xml qa/run-2.xml qa/run-3.xml"
