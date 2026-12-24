---
name: release
description: Ship a change - backend deploy, database migration, customer OTA update, or a native Android/iOS build. Use when asked to release, deploy, publish or roll back.
---

# Release

Production releases are started by a human. Claude prepares, checks and explains; it does not trigger production workflows without explicit approval in this conversation.

## Order
1. **Database first.** A human applies new migrations to production (`glocr-main`) before the code that needs them. Migrations must be backward compatible.
2. **Backend.** Merging to `main` deploys the backend to AWS Lightsail automatically (`.github/workflows/backend-lightsail.yml`, only when `backend/**` or listed packages change). Watch the run; check the health endpoint afterwards.
3. **Apps.**
   - **JS-only change** (no new native module, no `app.json` plugin/permission change): OTA update with `.github/workflows/customer-ota.yml`. Publish to `preview`, test on a real phone, then promote the same build to `production`, one platform at a time.
   - **Native change**: store build with `customer-android-release.yml` / `customer-ios-release.yml` (partner: `partner-android-release.yml`). Needs the previous native build commit and a higher version code.
   - Admin, landing, catalogue: Vercel deploys on merge to `main`.

## Before
- CI green on `main`; release notes in `docs/releases/` if customers will notice.
- Payment changes tested in Razorpay test mode on preview.

## Rollback
- OTA: `customer-ota-rollback.yml` (rehearse on `preview` first).
- Backend: revert the commit on `main` (a new PR) to redeploy the previous version.
- Database: write a new forward migration; never edit an applied one.
