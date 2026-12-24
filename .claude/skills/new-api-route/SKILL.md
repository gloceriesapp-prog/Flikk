---
name: new-api-route
description: Add or change an Express route in backend/src/routes with auth, role checks, validation, AppError codes and a test. Use for any new backend endpoint.
---

# New API route

1. **Check first:** is there already a router for this area? (`backend/src/index.ts` mounts them; `ARCHITECTURE.md` lists systems.) Extend it rather than adding a parallel one.
2. **Copy the pattern** of `backend/src/routes/referrals.ts`:
   - `export const xRouter = Router();`
   - `requireAuth` then `requireRole('customer' | 'partner' | 'rider' | 'admin')` from `../middleware/auth.js`. Use `req.user.id` from `AuthedRequest`; never accept a user id from the body.
   - Validate every input (type, length, format) and `throw new AppError(status, 'STABLE_CODE', 'User-facing message.')` from `../lib/errors.js`. Pass errors to `next(err)`.
   - Ownership checks: a customer only sees their own rows.
   - Public (unauthenticated) route? Copy `backend/src/routes/affiliates.ts`: rate limit, identical response whether or not the record exists.
3. **Money:** amounts come from the server-side quote (`backend/src/lib/checkoutQuote.ts`), never from the request. Use the existing rounding helpers (`round2`); no hand-rolled float maths.
4. **Mount** it in `backend/src/index.ts` next to related routers.
5. **Logic in `src/lib/`** (pure functions where possible), the route stays thin.
6. **Test:** copy `backend/src/routes/authAccountPin.test.ts` (calls the real handler with hoisted Supabase mocks). Cover success, validation failure, wrong role and not-owner.
7. **Client:** add a thin typed function in the app's `src/api/` (copy `apps/customer/src/api/referrals.ts`).
8. Run: `cd backend && pnpm exec tsc --noEmit -p tsconfig.json && pnpm run lint && pnpm test`. Money/order/auth change → `reviewer` agent; auth or personal data → `security` agent.
