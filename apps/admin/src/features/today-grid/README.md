# Today on Gloceries

Open **Customer home → Today on Gloceries → Cards → Edit card & page**.

- **Automatic** uses the card’s stock/data rule. A failing rule may replace it with a backup card.
- **Manual display** keeps an enabled card in its scheduled slots even when that rule fails. It does not add a card to other time slots, override modifiers, change delivery coverage, or make products available.
- With no qualifying data, Manual uses the configured fallback tag and omits unavailable prices, MRP, counts and arrival times.
- **Card image** is the artwork on Home. **Page banner** is the header of the card’s destination. The full-width **Header image** above the grid is a separate App content setting.
- Card settings go through **Apply to draft → Save draft → Publish**. Uploading alone does not publish a card.
- Destination product sections retain the same service-area, approval, pricing and stock rules as before. Manual display can therefore open a page with a header and an empty product list.

`displayMode` is stored in the existing versioned JSON config. Missing values default to `automatic`; the shared validator rejects unknown values. No migration is needed for this option.

### Hero product carousel

Edit a scheduled hero under Cards, then choose **Hero content → Product carousel**. Select up to four products, arrange their order, and upload each slide image or choose Use product photo. Create product opens the normal catalogue form.

Each slide has optional **Store price (display)**, **MRP (display)** and **Selling price (display)** fields. Blank fields use catalogue values. The customer hero shows selling price and a crossed-out MRP when higher. Store price is retained in the editor. Display values never change catalogue, cart or checkout prices. Edit catalogue product saves separately.

Static artwork is retained when switching modes. Unavailable products are skipped. Apply to draft → Save draft → Publish activates changes. Mode, images and display prices use the existing versioned JSON config; no migration is needed.

### Six-card Home layout

Home displays the featured card followed by up to five regular cards in three equal columns and two rows. Under **Time slots**, existing scheduled cards retain their order. The server fills remaining spaces using **Backups** in order, applying the same visibility, stock and customer eligibility checks. Disabled or duplicate cards are skipped; missing eligible content is never fabricated. The loading state uses the same six-tile geometry.

Five regular cards may also be scheduled explicitly. This uses the existing JSON config and needs no database migration. Deploy the updated backend alongside the customer UI to enable the sixth tile; older backend versions still return at most four regular cards.
