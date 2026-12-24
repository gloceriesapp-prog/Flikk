# 0004 — npm for Expo apps, pnpm for Node/web

- Status: accepted

## Decision
Expo apps (customer, partner, rider) use npm — Expo/Metro tooling assumes it. Backend, admin, landing use pnpm with their own lockfiles. No bun.

## Consequences
Run installs inside each app with its own manager. partner and rider are npm workspaces of the root `package.json`; customer has its own `package-lock.json`.
