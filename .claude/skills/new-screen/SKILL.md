---
name: new-screen
description: Add a screen to the customer, partner or rider Expo app with loading, empty and error states, tokens, React Query and a test. Use for any new mobile screen.
---

# New screen (Expo apps)

1. Read the app's `CLAUDE.md` first (`apps/customer`, `apps/partner` or `apps/rider`).
2. **Place:** `apps/customer/src/screens/<area>/<Name>Screen.tsx` (same layout in partner/rider). Register it in the app's navigator.
3. **Data:** a thin function in `src/api/<area>.ts` (copy `apps/customer/src/api/referrals.ts`), used through React Query (`useQuery`/`useMutation`). Never compute prices or totals on the client; show what the server returns.
4. **States, all four:** loading (skeleton), empty (helpful message + next action), error (message + retry), and content. Small example: `apps/customer/src/screens/wishlist/WishlistScreen.tsx`.
5. **Style:** NativeWind classes and colours from `apps/customer/src/theme/tokens.ts` (`actionColors` for Add, quantity, cart and pay). No new hard-coded hex. Font Figtree. Don't change the brand-vs-action colour (decision 0005 is open).
6. **Copy:** no invented prices, discounts, ratings, delivery times or health claims. Use `₹[XX]`, `[X] min`, `[Shop name]` placeholders.
7. **Accessibility:** `accessibilityLabel` on icon-only buttons, touch targets ≥ 44 pt, text scales.
8. **Test:** copy `apps/customer/__tests__/freeDeliveryProgress.test.tsx`. Cover each state.
9. Run in the app folder: `npm run typecheck && npm run lint && npm test -- --runInBand` (partner/rider: `npx tsc --noEmit && npx eslint .`). If the flow is critical (login, cart, checkout, payment), add or update a Maestro flow in `apps/customer/.maestro/flows/`.
