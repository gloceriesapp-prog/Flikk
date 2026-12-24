# 0003 — Razorpay for customer payments

- Status: accepted

## Decision
Customer payments use Razorpay (orders + native checkout, UPI-first, webhook `/payments/webhook`). Cashfree was tried and replaced. Shop and rider payouts are manual bank transfers recorded in admin.

## Consequences
Contract and release notes: `backend/PAYMENTS.md`, `backend/RAZORPAY_RELEASE.md`. Development uses test mode only.
