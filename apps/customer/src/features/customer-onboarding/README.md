# Customer profile setup

After OTP verification, the existing secure session is saved as before. The root
navigator reads `GET /auth/customer-onboarding` before opening the normal app.

- Existing customer: no onboarding row, so the normal location/Home flow opens.
- New customer: a database trigger creates a pending row atomically with the
  public customer account. The first page asks for their name; the next asks age.
- Name saves to `users.name`, the existing Profile/Settings field. Its profile
  query is invalidated so the account card shows the saved name.
- Age is a whole number from 1–120, stored in `customer_onboarding.age`. The
  completion timestamp records when that age was supplied; no birthday is inferred.
- Reopening the app or verifying another OTP resumes the server's unfinished
  step. Failed saves retain the input and expose retry. Repeated completion
  requests return the saved state without changing the age.

The server owns account identity and progress. Clients cannot supply a user ID,
role, completion timestamp, or both fields in one request. Incomplete setup keeps
app navigation and queued notification navigation behind the root gate. Guest
browsing is unchanged. Personal setup data stays out of catalogue persistence.

## Structure

`api.ts` validates server responses; `useCustomerOnboarding.ts` owns account-scoped
queries/mutations. `CustomerAccountGate.tsx` chooses loading, setup, or normal app.
The separate navigator owns name/age routes; `components/` contains the shared
layout/status UI and `screens/` contains just each form. No identity or profile
fields are passed through navigation parameters.

## Rollout order

1. Apply `backend/migrations/20261201090000_customer_profile_onboarding.sql`
   through the existing checksum-tracked database migration process. Inspect
   pending migrations before applying; do not silently apply unrelated changes.
2. Deploy the backend routes and service in `backend/src/auth/customerOnboarding.ts`.
3. Verify the authenticated state endpoint, then release/reload the updated
   Customer app. Errors on a supported endpoint show retry; a failed lookup
   never marks an unfinished account complete.

## Legacy API compatibility and post-OTP loading

The deployed API may predate the setup route. Only a route-not-found 404 permits
an authenticated `/auth/me` compatibility check. A valid legacy account response
with no setup capability opens the existing app flow (`supported: false`); this
does not write a completion record or profile fields. The upgraded backend
advertises `customer_onboarding_supported`, preventing that fallback if its
setup endpoint is misrouted. Authentication failures, 5xx, account-not-found and
malformed setup responses always remain errors. Legacy compatibility is fresh
for only 30 seconds, so a later rollout can enable the real setup flow.

The account query uses `networkMode: always` and no automatic query retry:
OTP has just demonstrated API connectivity, and a stale native reachability
hint must not leave the login gate paused forever. Actual HTTP failures use the
API deadline and show the existing Retry action. A successful API response
reconciles the shared online state so Home queries resume too.

The migration does not backfill or overwrite existing customers. Its table has
RLS enabled and grants only backend `service_role` access. Account deletion
cascades to the age/setup record. Partner and rider sign-in flows are unchanged.

## Verification

Customer tests cover gate behavior, malformed responses, name/age validation,
inline retry, name display in Profile, and exclusion from persisted catalogue
data. Backend tests cover owned writes, existing-user bypass, step order,
idempotency, app-account restrictions, and invalid/malicious fields.

`node backend/scripts/test-customer-onboarding-migration.mjs` also exercises the
actual SQL in an isolated Unix-socket-only PostgreSQL cluster. It needs local
`initdb`, `pg_ctl`, and `psql`; it never connects to a production database.
