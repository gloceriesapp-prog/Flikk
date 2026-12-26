# CI selection and recovery

Pull requests run CI once. Superseded PR runs are cancelled; pushes to `main`
run the entire suite so Lightsail's exact-commit CI dependency remains intact.
Android production builds are manual and retain their signing, version-code and
reviewed-default-branch safeguards.

## Cross-app dependencies

- Backend tests import customer, admin, partner, rider and partner-dashboard code.
  Changes in any of those directories must select backend tests.
- Admin imports backend store validation, so backend changes select web checks.
- Backend changes select SQL security tests, including changes in authorization
  code that may affect database access without changing a migration.
- Shared packages, root dependencies/patches, CI scripts, workflow files and
  native configuration select every suite. Documentation-only changes can skip
  app jobs after successful change detection.

`ci-gate` is the final result check. A required job must succeed; an unselected
job can succeed or be skipped. A failed filter, missing filter output, missing
job result, failure or cancellation cannot produce a successful final gate.
The gate has regression coverage in `scripts/ci-gate.test.mjs`.

## Local verification

```sh
node --test scripts/ci-gate.test.mjs
actionlint .github/workflows/ci.yml .github/workflows/customer-android-release.yml .github/workflows/partner-android-release.yml
git diff --check
```

Also check path selection when changing filters: partner code selects backend
and mobile; partner-dashboard selects backend and web; backend selects backend,
SQL and web; customer selects backend and customer; shared/config/workflow
changes select all five groups; documentation alone selects none.

## Account-level failures

If jobs are rejected before a runner starts, the annotation on the run says why
(for example a failed account payment). Changing workflow code or rerunning
cannot fix it; the account owner has to. This repository is public: never commit
anything on the assumption that only the team can read it, and do not forge
commit authorship or bypass checks to make a blocked deployment pass.
