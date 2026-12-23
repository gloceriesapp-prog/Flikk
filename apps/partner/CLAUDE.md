# Partner app — apps/partner

Expo React Native app for shop owners: accept, pack and manage their catalogue and store. npm workspace of the root `package.json` (install with `npm ci` at the repo root).

## Folders (src/)
`api/` backend calls · `screens/` · `components/` · `features/` · `store/` (Zustand) · `theme/` · `navigation/` · `observability/`.

## Rules
- Follow the same patterns as `apps/customer` (API module shape, React Query for server data, Zustand for client state). A bug fixed in one app's shared pattern should be checked in the other two.
- This is a work tool used between tasks: big targets, clear status, works on slow networks and with gloves/sunlight. Every action shows a loading and an error state.
- Order and money rules live on the server. The app never decides who gets an order or how much anyone is paid.
- Release docs: `ANDROID_RELEASE_QUALITY.md`, `PRODUCTION_RELEASE_PIPELINE.md`, live orders: `PARTNER_LIVE_ORDERS.md`.
- Extra CI check: `npm run test:android-release-quality`.

## Checks
```bash
npx tsc --noEmit && npx eslint .
```
