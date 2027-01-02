@AGENTS.md

## Bulk upload (`/bulk`)
- CSV/JSON columns and checks are in `src/lib/bulk.ts`; the server re-checks every product (`bulkRequest`, `validateInput`).
- Add JSON (`components/AddJson.tsx`) loads pasted JSON like a chosen file. `category` must be the sub-category's own. `ingredients` is written after `create_bulk_product`, which does not take it.
- MRP only: a `price` column or key is refused. Never default or fill in an MRP. Missing stock is 7 and marked; 0 stays 0.
- `products.submitted_by` is not readable with the public key. A new `products` column needs its own `grant select (column)`.
- Save through `create_bulk_product` only: it blocks a second product with the same name in a store.
- Needs migration `20261230180000_bulk_products.sql`. Local test without R2: `backend/scripts/local-media-stub.cjs`.
