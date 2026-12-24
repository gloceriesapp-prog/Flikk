# 0002 — One Express backend for every app

- Status: accepted

## Decision
A single Node/Express API (`backend/`) serves customer, partner, rider, admin and website, with role-scoped routes. Supabase provides Postgres, phone-OTP auth and storage.

## Options rejected
- Microservices or one backend per app — more deploys, more failure points, no benefit at current volume.
- Hand-rolled auth/storage — Supabase already provides them.

## Consequences
Shared logic (pricing, orders) lives in one place. Revisit only when a measured limit appears.
