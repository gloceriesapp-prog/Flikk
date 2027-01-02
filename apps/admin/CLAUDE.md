@AGENTS.md

- A store can be added by name alone (no owner): "Setup pending", kept closed. The owner is added on the store page (`api/stores/[id]/owner`) once `missingForGoLive` is empty (migration 20261230160000).

## Product approvals
- Approve/reject only through `lib/productReview.ts` (DB function `review_product`): it re-checks the product and records who and when. Don't update `approval_status` directly.
- New products are paged (`api/approvals/products/bulk`); never load the whole pending list.
- Already listed: `similar_products` finds same or similar names; Compare decides through `decide_product_photo` (one transaction, old photos kept in `product_photo_changes`). A shop can have a name approved once (database trigger).
- Add product → Paste JSON (Products page only) saves as pending (`fromPaste`); a normal Add saves live.
- There are thousands of products: read whole lists with `backend/src/lib/readAllRows.ts` (Supabase stops at 1,000) and draw them a screenful at a time.
