# Customer profile setup

New signed-in customers finish setup on one page: required name and optional
email. There is no age page, logo, language picker or progress indicator. Continue
is disabled for an invalid name or a nonblank invalid email. Failed saves retain
both fields. The account gate opens the normal app only after server-confirmed
completion; no client-only completion flag is used.

The API validates one name/email patch and calls
`complete_customer_profile_onboarding`. That transaction locks the owning user and
setup row, saves the profile, and marks setup complete. Completion retries do not
overwrite completed profiles. Existing customers without a setup row bypass it.

Apply `backend/migrations/20261221120000_customer_name_email_onboarding.sql` before
deploying the updated API. It removes the age-completion constraint and adds a
service-role-only completion function. Historical ages and completed accounts are
retained. Legacy `age` responses resume on the single name/email page. The new
page requires the updated API to complete setup.

Tests cover optional email and name validation, retries, completion/cache updates,
legacy compatibility, account ownership, idempotency, and unexpected fields. SQL
migration validation/deployment is separate from the mocked API tests.
