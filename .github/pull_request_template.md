## What

<!-- One or two lines. One task per PR. -->

## Why

<!-- The problem or ticket. -->

## Screenshots / recording

<!-- UI changes: before and after. No real customer names, phones or addresses (the repo is public). -->

## Checks run

<!-- Paste the commands you ran and their result (see the pre-push skill). Say what you did NOT run. -->

- [ ] Typecheck, lint and tests for every changed app
- [ ] Tested on a real phone / browser (if UI)
- [ ] New migration: manifest regenerated, RLS on, backward compatible, a human will apply it to production

## Risk

<!-- Touches money, checkout, orders, payments, auth, RLS or personal data? Name it and what could break. -->

- [ ] `reviewer` agent run (money / orders / auth)
- [ ] `security` agent run (auth / RLS / secrets / personal data)

## Docs

- [ ] Updated the matching `CLAUDE.md`, `ARCHITECTURE.md`, skill or decision file (or nothing changed how things work)
