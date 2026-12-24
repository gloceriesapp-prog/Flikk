# Branch protection — the owner must turn this on in GitHub

Files in this repo **cannot** block merges. Until these settings are on, anyone with write access can merge around CI and the workflow is only advice.

GitHub → **Settings → Rules → Rulesets → New branch ruleset**, name `main`:

- [ ] Enforcement status: **Active**
- [ ] Target branches: **Include default branch**
- [ ] Bypass list: **empty**
- [ ] Restrict deletions
- [ ] Block force pushes
- [ ] Require a pull request before merging
  - Required approvals: **0 while the owner works alone** (GitHub does not let you approve your own PR). Change to **1** when the first developer joins.
  - Dismiss stale approvals when new commits are pushed
  - Require review from Code Owners: **off while solo**, on when the team grows (uses `.github/CODEOWNERS`)
  - Require conversation resolution before merging
- [ ] Require status checks to pass: **`ci-gate`** (the CI job that aggregates all others), and require branches to be up to date. The check only appears in the picker after CI has run once on a PR.

Also:
- [ ] Settings → Advanced Security: turn on **secret scanning** and **push protection** if available on your plan. If it needs a paid add-on, the gitleaks job in CI (part of `ci-gate`) does the same job.
- [ ] When the team grows: replace the owner handle in `.github/CODEOWNERS` with a person or team.
