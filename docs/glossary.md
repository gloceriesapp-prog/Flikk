# Glossary

| Word | Meaning |
|---|---|
| Customer | Person ordering in `apps/customer` (`users.role = 'customer'`) |
| Partner / store owner / shop | A local shop selling on Gloceries; uses `apps/partner` (`role = 'store_owner'`) |
| Rider | Delivery person; uses `apps/rider` |
| Admin | Founder/ops using `apps/admin` |
| Order | One shop's part of a purchase (`orders` row) |
| Trip | A purchase spanning one or more shops: several orders sharing a `trip_id`, one payment, one delivery fee |
| Quote | Server-calculated bill for a cart; the app shows it, never computes it |
| Checkout attempt | The atomic step that turns a quote into order(s) and reserves offers |
| Welcome offer / ladder / slot / step | Reward on a new customer's first orders, one step per delivered order (`welcome-delivery`) |
| Promo code | A typed code with a discount (`promo_codes`) |
| Referral | Customer-to-customer invite tracking (no reward) |
| Affiliate | Rider/promoter/shop with a marketing link `gloceries.com/r/<CODE>` |
| Lead | A phone number left on the affiliate page, before sign-up |
| Attribution | The permanent link between a new customer and the affiliate who brought them |
| Dispatch | Offering a packed order to nearby online riders |
| Handling fee | Separate platform fee shown on the bill |
| Block | One part of a quick category page that admin can move or hide in the Page builder (section, card row or built-in) |
| Server-driven content | Home sections, banners, copy and flags delivered by the backend, editable in admin |
| Staging | `flikk-staging` Supabase project — safe for tests, currently paused |
| Production | `glocr-main` Supabase project — humans only |
