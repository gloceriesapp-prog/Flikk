# Customer app — apps/customer

Expo 57 · React Native 0.86 · React 19 · NativeWind 4 · FlashList 2 · Reanimated 4 · React Query 5 · Zustand 5 · expo-image. npm, own `package-lock.json`. Package id `com.gloceries.customer`.

## Folders (src/)
- `api/` — one file per backend area; every request goes through `api/client.ts` (`apiRequest`). Say which backend route a function maps to.
- `screens/<feature>/` — screens and their private components.
- `components/` — shared UI (PrimaryButton, PriceText, RupeePrice, ErrorFallback, OfflineBanner, AppImage…). Reuse before creating.
- `features/<feature>/` — cross-screen logic (welcome-delivery, checkout-recovery, cart-reminders…).
- `store/` — Zustand client state. Server data belongs in React Query, not Zustand.
- `theme/` — `tokens.ts` (colours, `actionColors`), `fonts.ts` (Figtree), `typography.ts`.
- `navigation/` — React Navigation (native-stack + tabs).
- Tests: `__tests__/` (Jest). End-to-end: `.maestro/` (see its README).

## Rules
- Prices, totals, discounts and fees come from the server quote. Never compute money in the app.
- Server-driven content (home sections, banners, copy via `useCopy`, welcome offer status) stays server-driven. Don't hard-code what admin can edit.
- New/changed screens: loading (skeleton), empty, error-with-retry, offline. Use the `new-screen` skill.
- Colours from `theme/tokens.ts`, fonts from `theme/fonts.ts`. No new raw hex in files you touch.
- Lists: FlashList. Images: `AppImage`/expo-image with fixed size. Animations: Reanimated (UI thread).
- Touch targets ≥ 44px, `accessibilityLabel` on icon-only buttons, `testID` on key buttons used by Maestro.
- Native changes (new native module, app.json plugins) need a store build, not OTA. Read `OTA_UPDATES.md` before shipping.

## Checks
```bash
npm run typecheck && npm run lint && npm test -- --runInBand --watchman=false
```
Release docs: `ANDROID_RELEASE.md`, `IOS_RELEASE_READINESS.md`, `OTA_UPDATES.md`. Performance notes: `PERF_AUDIT.md`.

Packing shortages: render retained `packing_state=unavailable` lines as removed. Customer bill and `item_refund` amounts/status come from the API. Tracking must refetch detail when packing_revision advances, and keep polling while item_refund_pending is true after delivery. My refunds aggregates actual item amounts, not the original capture. Never recompute a refund or coupon eligibility on device.
