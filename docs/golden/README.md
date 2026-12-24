# Golden examples — copy these patterns

When you build something of this kind, open the example first and match its structure, naming, error handling and tests. If you find a better example, replace the entry in your PR.

| Pattern | Example | Why this one |
|---|---|---|
| Backend route (auth, role, AppError, retry on unique code) | `backend/src/routes/referrals.ts` | Clear auth/role guards, explains its decisions, collision-safe code generation |
| Backend public route + rate limit + shared-secret | `backend/src/routes/affiliates.ts` | Same answer whatever happens (no data leaks), TokenBudget limits |
| Money logic + tests | `backend/src/lib/checkoutQuote.ts` + `checkoutQuote.test.ts` | Server-side pricing with focused tests |
| Route unit test with mocked Supabase | `backend/src/routes/authAccountPin.test.ts` | Calls the real handler, hoisted mocks, small fixtures |
| Concurrency test against real Postgres | `backend/tests/sql/order-safety-concurrency.py` | Proves races can't double-spend |
| Feature module with policy + service + tests | `backend/src/welcome-delivery/` | Pure policy functions separated from DB service, README with rollout notes |
| Migration with RLS, server-only tables, security_invoker view | `backend/migrations/20261223100000_affiliates.sql` | Constraints, indexes, RLS on, revoke from client roles |
| Customer API module | `apps/customer/src/api/referrals.ts` | Thin typed functions over `apiRequest`, says which route it maps to |
| Customer component with loading/empty/error | `apps/customer/src/screens/wishlist/WishlistScreen.tsx` | UNVERIFIED as best-in-class: small and covers states; replace when a better screen exists |
| Customer test | `apps/customer/__tests__/freeDeliveryProgress.test.tsx` | Component behaviour test |
| Admin API route | `apps/admin/src/app/api/customers/[id]/route.ts` | `requireAdmin()`, service-role reads, typed route context |
| Admin page | `apps/admin/src/app/(dashboard)/affiliates/page.tsx` | Fetch, stat cards, filters, table, dialog, masked phones |
| Website server route calling the backend | `apps/landing/src/app/r/[code]/route.ts` | Validates input, never blocks the visitor, short timeout |
| Maestro end-to-end flow | `apps/customer/.maestro/flows/` | Subflows for login/location/cart reuse |

Gaps (no good example yet — create one and add it here): partner app screen, rider app screen, React Query hook with optimistic update, form with React Hook Form.
