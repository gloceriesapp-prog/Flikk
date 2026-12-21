# Current Codex handoff

Updated: 2026-12-18, Asia/Kolkata. Source snapshot: `a6c95387`
(`Scheduling only in Pre order mode`), branch `codex/wip-snapshot-2026-12-16`.

This is a navigation and product-state handoff, not a production audit. Read the
current files and Git diff before editing: other work can land after this snapshot.
Current code supersedes the older designs discussed in the chat.

## Latest Home design

- Header app tiles: **Glo Now**, **Meat & Seafood**, **Mallige & Puja**,
  **Pre order**, **Send**. Meat is included only when its published tab exists.
- Tile definitions, sizes and selected fills live in
  `apps/customer/src/screens/home/app-tiles/appTiles.ts`; selection lives in
  `useAppTileStore.ts` in that directory.
- Glo Now is the normal shopping feed. Meat switches to the actual meat tab.
  Puja, Pre order and Send replace the Home feed in place through
  `app-tiles/views/TileViewContent.tsx`.
- Quick categories are shown in Glo Now, not on Meat or the three dedicated tile
  views. Their icon row collapses into labels when scrolling. Preserve the
  horizontal selection position and the existing vertical scroll plumbing.
- **Latest base header red is `#D72620`, not the earlier sampled `#C73C32`.**
  Quick categories now have their own rich colours, defined centrally in
  `header-theme/homeHeaderPalette.ts` (`TAB_HEADER_COLORS`). Do not restore
  the older all-green or shared-red design without a new request.
- Current category colours: Grocery `#8A5A2B`, Fresh `#2E7D46`, Meat `#0B5E85`,
  Icecream `#9B7BC9`, Snacks `#C8571B`, Sweets `#B36469`, Christmas `#1A396A`.
  The fallback is `#4F7FA8`. These category headers use white foreground text.
- Dedicated tile starting tints: Puja `#EEF6EA`, Pre order `#E4F2F5`,
  Send `#FFF1C2`. Puja has a carousel whose tint follows its centred card.
- Home layout and tile/category synchronisation live in `HomeScreen.tsx`.
  Header measurement/translation live in `top-header/` and `navigation/home/`.
  The latest header fix removes stale reserved space above search.

## Navigation and order modes

`apps/customer/src/components/BottomNavBar/navMode.ts` is the shared mode config.
Avoid separate hard-coded tab arrays or visibility rules in new components.

| Mode | Bottom tabs | Call to order | Cart |
| --- | --- | --- | --- |
| Shop | Home, Categories | Shown | Shown |
| Pre order | Schedule, Bookings, Account | Hidden | Shown |
| Send | Home, My sends, Account | Hidden | Hidden |

The compact mode pill uses 76 dp per tab plus 16 dp total padding, bounded by
screen width. Leaving Home resolves to shopping navigation.

- **Scheduling is offered only in Pre order mode or an existing pre-order
  product cart.** Ordinary shopping must not regain the Now/Schedule chooser.
- `CartScreen.tsx` derives this from `offerScheduling`. If ordinary shopping
  needs a slot or shops are closed but schedulable,
  `ScheduleInPreorderNotice.tsx` offers **Open Pre order**. Leaving the mode
  clears an ordinary scheduled selection; product pre-order bookings retain
  their own logic.
- `views/preorder/` owns its date/slot experience and uses existing pre-order
  product cards. Do not replace it with the normal immediate-order flow.
- **Send supports isolated route selection and payment-method selection.** Booking, rider dispatch and pricing
  integration are not implemented merely because the page and tabs render.

## Existing cart, addresses and bento

- `screens/cart/components/CheckoutHeader.tsx` and `CheckoutScrollLayout.tsx`
  own the expanded curve/savings header and compact scrolling header.
  `CartCheckoutFooter` keeps address and payment controls outside the scroller.
- `CheckoutEtaBadge.tsx` uses one rounded charcoal frame containing red flip
  digits and the MINUTES label. It displays live ETA data, not a hard-coded 22.
- Cart quantity numbers use the brand pink. `CartItemRow.tsx` shows a struck
  MRP to the left of selling price only for a valid higher original price;
  both amounts reflect quantity. This is display logic, not billing authority.
- `CartAddressDistanceNotice.tsx` compares a saved delivery pin with reliable
  live device GPS, suppresses nearby/unreliable/stale measurements, and places
  a warning above the pinned address bar. Never compare two saved delivery pins
  and call that the user's current location.
- `screens/location/selection/`, `SelectLocationScreen.tsx`, and shared
  `SavedDeliveryAddressCard.tsx` implement the location selector. Recent
  typography reductions are already present; avoid resurrecting oversized text.
- The active Home bento entry is `today-grid/TodayGridSection.tsx` →
  `ScheduledTodayGridSection` → `components/TodayGridView.tsx` →
  `carousel/BentoCarousel.tsx`. Server/Admin schedule data takes precedence,
  with the local schedule as fallback. Curated and fresh-only implementations
  also exist; do not assume they are the active entry point.
- Preserve real product availability, cart controls, collection destinations,
  cached fetching, carousel loop rebasing and reduced-motion behaviour.
- An earlier Noon bento inspection was blocked by an iPhone XCTest passcode
  prompt. This documentation refresh did not perform a new phone comparison.
  Do not claim a fresh pixel-level visual verification from these notes.

## Android reference styling update (2026-12-18)

- Destination colour families are centralised in
  `screens/home/app-tiles/appTilePalettes.ts`: coral Glo Now, coastal-blue
  Meat & Seafood, jasmine-green Mallige & Puja, teal-mist Pre order and amber
  Send. Selected tile fills, header tints and relevant page surfaces share
  these tokens. Pre order now uses dark copy on its pale teal hero.
- Header option cards use responsive square sizing: four full cards plus a
  small (about 20%) fifth-card preview, with 8 dp gaps. `appTileSize` measures
  the available row width; four-or-fewer cards fit fully. 72 dp and 20 dp
  corners are the fallback proportions. Every inactive face is solid white, including
  Send. Only the selected card uses its destination gradient; selection does
  not resize, lift or shift it.
- Send's accent is `#FFCC33`. The route card has a highlighted pickup field,
  outlined drop field, a measured dashed connector and an intermediate swap
  control. Connector/swap positions follow row layout, including wrapped text.
- A shopping delivery location is no longer silently treated as a parcel pickup.
  Explicit pickup/drop props and callbacks are supported. Swap requires both
  nonblank addresses and a handler. The default preview explains that booking
  is coming soon instead of exposing inert actions. The live card uses SendRoutePlanner.

## Working-tree carryovers at the start of this refresh

These pre-existing edits were preserved, not reverted or staged:

- `QuickCategoryTabSurface.tsx`: inactive white overlay opacity 0.25.
- `CuratedBentoSection.tsx`: uses `HOME_HEADER_BACKGROUND` instead of the old
  `HOME_HEADER_GREEN` symbol.
- `HomeSearchSheet.tsx` and `HomeSearchActions.tsx`: white search surfaces.
- Untracked `.token-savior-cache.json`: tool cache, not application source.

The scheduling edits initially staged during inspection were subsequently
committed as `a6c95387`. Always re-read status rather than assuming that index
state is still current. Do not reset, stage or commit another task's changes.

## Validation and operating boundaries

- Customer TypeScript check passed during this refresh: `npx tsc --noEmit`
  from `apps/customer`.
- Focused current UI tests are listed in the refresh report below. Earlier chat
  test counts apply to their earlier code snapshots, not automatically to HEAD.
- Run customer Jest from `apps/customer`; use `--watchman=false` when the
  sandbox blocks Watchman's state directory. Do not run root `npx jest` and
  accidentally install a different test runner.
- No database, catalogue, secret, deployment or payment-provider verification
  was performed in this refresh. Preserve existing AWS/secret instructions;
  do not copy credentials into handoffs or logs.
- The iPhone session and Metro port used earlier may be stale. Confirm them
  before device work. An Expo manifest returned from `/reload` is not proof
  that the phone reloaded; inspect the resulting UI.

## Refresh report

On 2026-12-18, six focused suites passed (25 tests): `appTiles`, `navMode`,
`homeHeaderColor`, `preorderView`, `sendView`, and `callToOrderNavigation`.
The customer TypeScript check also passed. No app behaviour was changed as
part of this documentation refresh; the four pre-existing UI edits above remain.

### Top-card background transition fix
- Shared header controller schedules native tint animations directly from its store subscription; nested UI worklet dispatch left old colours painted on the connected Android phone.
- Solid palettes no longer add a duplicate opaque gradient. Puja callbacks publish header colours only while Puja is selected and Home is focused, retaining the centred slide on product refresh.
- Switching feeds releases outgoing shelf observers before preparing the next destination. Puja list cards are memoized after profiling showed repeated unchanged rows during tint updates.
- Physical Android checks, regression tests, TypeScript and lint. Development profiling of Meat to Pre order improved worst commit from about 1998 ms to 711 ms; these are development timings, not release FPS guarantees.

- Follow-up tap responsiveness: removed the cache-ready shortcut that synchronously mounted shelves with the selected top tile. Both cached and cold feeds now use deferred preparation; existing query caches remain in use. Removed redundant readiness/account/location subscriptions from HomeScreen.

### Fresh produce selector Android overlap
- FreshProduceTabs now draws each curved outline in its own clipped tab cell instead of translated groups on a full-width SVG. This fixes Fruits/Village Fresh outlines shifting across neighbours on Android. The three existing choices, imagery, colours, counts and selection logic are preserved. Heading text can shrink/wrap within its row at narrow widths. Physical Android selection checks, seven focused tests, TypeScript and lint passed.

### Home loading reference (Noon Android)
- Observed Noon category switching: header/search/tabs remain visible, a rounded grey collection panel with lighter card placeholders appears below, then real content replaces it.
- HomeTabSkeleton now uses that lightweight collection/card geometry. Header startup cover lifts as soon as address/coverage and tabs resolve; HomeFeedReadiness owns product/photo loading below the live header.
- Readiness still uses real query/image events, reuses loaded destinations, ignores background refresh/prefetch, bounds photo waits and offers retry for stuck data. No artificial minimum loading delay.
- Sixteen focused loading/readiness tests, TypeScript and lint passed. App reload sent and Android browsing checked.

### Home green gradient (19 December)
- Home All uses #6BB353 at 0%, #288237 at 42% and 100%. HOME_HEADER_BASE is shared by the sticky search/category surface and compact welcome gift panel; other top-card palettes and gift layouts remain unchanged.
- The status strip follows the base colour as the header scrolls away. No video/animation renderer was re-enabled.
- Android was disconnected during this change; verify live device appearance when reconnected.

### Deal Zone navbar button
- Shopping bar order: Home, Categories, Deal Zone. IconlyDiscount.tsx preserves the supplied SVG outline and follows the existing tint/size rules. Button only: no route/screen was added, and tapping it intentionally leaves the current screen unchanged. Schedule/Send bars and Call to order stay unchanged.

### Send amber backdrop
- SendBackground.tsx holds the exact six-stop palette (0%, 18%, 38%, 62%, 76%, 100%). Status strip, tile header and hero/route area draw clipped slices of one measured gradient; hero no longer restarts a cream-to-white background.
- SendView measures the hero + route block once per geometry change; repeated/invalid measurements are ignored. Layers are noninteractive, and no per-frame state updates or timers were added.
- Added a subtle amber ribbon behind the existing hero, matched Send’s active tile to the amber palette, and preserved text, route controls, booking-preview behaviour and lower sections.
- Android was not connected for live visual verification.

- Send follow-up: orange gradient now uses #FFF1DF (0%), #FFBB79 (38%), #EF772E (62%), #FFBB79 (77%) and white (100%). Hero badge, old heading, location highlighter and description replaced with “Pick, drop or shop. We've got it.” Existing parcel artwork, coming-soon notice and route controls remain.

### Meat & Seafood burgundy header
- Header uses #862B32 → #AA3941 → #C65458 at 0/50/100% on iOS and other non-Android platforms. Android uses solid #AA3941, including the status strip and search backing. Meat aliases resolve through the same palette. The selected top-card artwork, products and section layouts remain unchanged.

- Meat & Seafood palette updated to #A8152C → #C32235 → #D83841 at 0/50/100%. The existing Android solid-colour rule now follows the shared middle stop, #C32235.

- Meat header now ends in a 10-point static pixel fringe below its search row. The shared PixelEdge renderer matches the supplied reference and uses the current platform-specific red endpoint over white. It participates in measured layout so the feed clears it. Other headers are unchanged.

- Placement correction: the Meat pixel fringe is below the category header artwork/banner, not in the pinned search row. Banner and edge have no gap; normal section spacing follows the edge.

- Removed the separate “Meat delivery in …” notice from Home and category pages, including its unused component and display-specific delivery-window lookup. Shared header/cart delivery estimates and checkout rules are unchanged.

### Send route selection — 2026-12-19
- `features/send-route/store.ts` owns non-persisted pickup/drop drafts, pending selection IDs, session guards, route revision and separate payment selection. Account reset clears all draft data.
- `SendRoutePlanner.tsx` opens the existing location sheet/map with a Send endpoint context. Confirmation returns to Home/Send; it does not change the grocery delivery/default address or require grocery store coverage. Map selection does not imply Send service coverage.
- The route card shows semibold app-font prompts, floating Pickup location/Drop-off location labels and address text. Both distinct endpoints reveal the pink Continue to payment button inside the same card. Swap invalidates old payment selection.
- PaymentMethod source `send` saves only to the Send draft, then goes back. Cart/profile/recovery selections remain separate. No Send quote, booking, charge or dispatch API is wired; the picker states that no payment will be taken.
- Validated with route store/planner, location/map, card/view and cart/payment regression tests, TypeScript and ESLint.

### Send delivery details and review — 2026-12-19
- The home route-card CTA now opens `SendDeliveryDetails`, then `SendCheckout`, then the existing payment-method selector. New screens/components live under `src/screens/send/`; form defaults, validation and geographic distance live in `features/send-route/details.ts`.
- Editable route summary, +91 pickup/drop contacts, Buy for me list/budget, regular parcel illustration/type/description, separate handover notes and optional tips are draft state. Required names/valid Indian mobile numbers and positive shopping budget are checked before review; payment selection revalidates the draft and revision.
- Editing a map location uses SendSelection.returnTo to pop back to delivery details. Swapping locations also swaps contacts and handover notes. Draft edits clear the payment selection; account reset clears the whole draft.
- Warm amber/white cards, Figtree semibold text, pink actions, keyboard-aware forms and a safe-area footer follow Gloceries styling. No reference-app discounts, charges, ETA or policies were fabricated. Distance is explicitly labelled approximate straight-line; quote/timing remain pending.
- This is still a draft/review flow: no Send booking/quote/payment-creation/dispatch API exists. Payment picker returns a preference to SendCheckout; it never places a grocery order or charges money. Extra-large service limits remain unconfigured rather than asserted.

### Send reference option alignment — 2026-12-19
- Address details now includes the contact editor behind its Edit button (opens initially for incomplete contacts), measured route connector, midpoint swap and distance band. No separate contact card. Checkout shows the read-only route.
- Buy for me is a checkbox; Package details collapses without losing draft data. Regular/disabled Extra large selector and horizontal Fragile/Electronics/Documents/Clothes/Food/Other chips follow the reference option arrangement.
- Checkout has the offers entry (explicit no-offers state), separate instruction tabs, ₹2/₹4/₹6/custom optional tips, rider artwork, pickup/package/payment summary and legal link. Re-tapping a selected preset clears the tip.
- Terms opens the existing admin-configured terms URL with an unavailable fallback. No reference-app coupon, ETA, max weight or cancellation fee is invented. Brand actions remain pink and text uses Figtree.

### Send portrait actions and image shortcuts — 2026-12-19
- Preserve SendHero and the always-visible pickup/drop input card at the top. Below them, SendServices renders “What do you need?” without a subtitle, two portrait gray Send/Receive cards and a four-column Documents/Food/Keys/Gifts row.
- SendArtwork uses the six supplied images.gloceries.com/icons PNGs via AppImage, with local outline fallbacks. Icons adapt to device width and retain contain sizing.
- Shared useSendLocationAction starts pickup for Send and drop for Receive. Item shortcuts save the package type, preserve selected addresses, and open missing-location selection or delivery details for a complete route.
- The parcel guide, ideas and promos no longer render in SendView; source remains available. The sign-off footer is full-width light gray.

- Send row sizing fix: item widths now live on measured native View columns (container width minus three 8pt gaps, divided by four). Artwork gets explicit numeric square dimensions. Keep Pressable layout styles static; callback-only layout produced the full-width Documents square visible in the device reference. Both entry cards also use static styles. Layout regressions cover 320/402/600-point rows.

### Compact Send address timeline — 2026-12-19
- SendAddressSummary now uses one connected black-marker timeline: pickup/delivery labels, recipient name/phone when present, address and per-endpoint Edit. Header type is smaller and address text uses regular Figtree.
- Large inline pickup/drop contact forms are removed. SendAddressEditor opens a focused sheet behind each Edit action, validates +91 contacts, discards cancelled edits and waits for iOS modal dismissal before opening the location picker. Required missing contacts open this editor on review.
- The address footer band pairs approximate straight-line distance with a ~12-minute planning pickup estimate, labelled subject to rider availability. This default is not a live assigned-rider ETA or a booking promise. The duplicate sticky pickup block was removed from delivery details.
- Shared SendScaffold uses a white status/header area, compact heading/card spacing and medium body text. Checkout remains separate and keeps its route/payment guards.

### Send address details reuse — 2026-12-20
- Confirming a new Send map pin opens the existing AddressForm with its Send selection context. The route is not committed until the person fills required house/recipient/+91 details and chooses Use address. Editing the map returns to the same open form and keeps entered fields.
- Explicit saved-address selections reuse the chosen recipient only if its pin still matches and recipient details are complete. Shared apartment pins never silently select another recipient; moved pins or incomplete records go through AddressForm.
- Logged-in saves use the normal address API with make_default:false and never call the shopping location setter. Guests can complete a local-only Send draft. Grocery AddressForm behavior is unchanged.
- Send route confirmation atomically updates only the selected endpoint, contact and handover instructions; addressId/mapAddress preserve source identity. Request/session guards reject cancelled or expired forms and late async completions.

### Android collapsed header and designed-band spacing — 2026-12-20
- Verified on connected Android CPH2381 with customer Metro on 8083 over USB. Do not use 8081 for customer while the rider server owns it.
- HomeCompactTiles pills now stay 28pt high inside their 44pt strip and cross-fade with the large tiles. Shared animated full-tile height had left the compact labels clipped under the search row on Android.
- DesignBand artwork headers use minHeight plus an in-flow heading with top/bottom padding. Long title/subtitle/delivery lines now grow the header instead of clipping into the product rail.
- ProductCardView bandPriceRow reserves one line (21pt), expanding naturally only when a higher MRP wraps. This removes the blank second price line under single-price cards while preserving price/MRP and card widths.
- Device screenshot confirmed complete pinned labels, visible band delivery text and reduced card footer space. Focused header/band regression suite: 14 tests passed; TypeScript and ESLint passed.

### Cart wording refresh — 2026-12-20
- Reworded cart headings and helpers for Gloceries: Review & pay, Your basket, Saved on your basket, Order breakdown, Item subtotal, Total due, Delivery preferences and Ready when you are / Continue with mobile.
- Recommendations, optional rider tip and unavailable-item notice also use refreshed wording. The stock notice accurately says the unavailable lines have already been removed and returns to the basket.
- New semantic cart locale keys avoid changing shared labels on unrelated screens. Layout, pricing, fee labels, policy content, stock removal and payment/sign-in callbacks are unchanged.
- Validation: 22 tests across 6 focused cart suites passed; customer TypeScript, changed-component ESLint and git diff whitespace checks passed.

- Follow-up: restored the guest cart footer to its original “Almost there”, “Login or sign up to place your order” and “Proceed with phone number” at the user’s request. Other cart wording changes remain.

### Cart recipient summary — 2026-12-20
- Added CartRecipientCard immediately above Your basket, matching the reference's compact white recipient row with name, mobile and Change.
- Uses the address selected for the current delivery pin, not unrelated account/default contact details. Missing details show a setup prompt; guest Change opens existing sign-in, missing address opens address setup, existing address opens AddressForm.
- Both recipient entry points share changeOrderRecipient. Address loading and unsaved instruction changes disable the top action to preserve pending edits. The existing delivery preferences UI remains.
- Focused recipient tests (2), customer TypeScript and ESLint passed.

### Cart bill redesign — 2026-12-20
- Inspected the Android Instamart reference bill and tapped handling/delivery labels. Updated BillDetailsCard to a white rounded card with uppercase compact heading, muted labels, right-aligned current/original amounts, dashed section dividers and bold Total due.
- BillFeeTooltip replaces centred fee dialogs with dark anchored speech bubbles, keeping the cart visible. Outside tap/Android Back dismiss; scrollable content and viewport clamping support long text. Explanations describe Gloceries charges without copying unverified GST claims.
- Optional Add a tip / Change opens CartTipSheet reusing existing RiderTipCard controls; amounts remain quote-driven, with guest actions omitted. Existing tip/preferences card remains unchanged.
- Charged fees, zero/FREE admin preferences, discounts, multi-store comparisons and payable totals retain their original logic. No fabricated reference fees or offers were added.
- Validation: 15 bill/tooltip/preview tests passed; TypeScript, changed component ESLint and whitespace checks passed.
- Device verification: rendered card on CPH2381 and tapped Handling fee. Dark bubble and pointer were correctly anchored, current bill stayed visible and dismissal worked. Screenshot /private/tmp/bill-tooltip-check.png.

- Bill typography follow-up: normal-case 18pt bold Figtree heading matches other cart titles; medium 15pt darker labels, 15pt current prices/actions and 18pt payable amount improve readability. Fee tooltip text is 15pt/22pt. Estimate-only heading uses the same cart title sizing. Bill calculations/interactions unchanged.

- Fresh banner background follow-up: headerBannerBackground resolves Fresh (by stable key or name) to TAB_HEADER_COLORS.fresh, matching its solid top header #2E7D46. Banner artwork, proportions, spacing and other category colors remain unchanged.

### Android Fresh overlap fixes — 2026-12-20
- Reproduced SelectLocation behind Home's high-z header and bottom navigation: sheet title/Close were obscured. LocationSelectionSheet and AddressDetailsSheet now use native transparent Modals above the browsing shell. Existing route, saving, cancellation and address-selection logic remains. Device verified selector heading/Close, full dimming and dismissal without address changes.
- Fixed PromoCardView's cut-off Order now button: bounded title/subtitle/CTA sizing and a separate right-hand image area. PromoCarousel reserves a font-scale-aware minimum height for group cards, preserving image-only posters and carousel navigation. Device verified complete CTA and separate copy/art.
- Reproduced quick-category selection highlight stuck under All while Fresh was active. Native selection surface now positions directly from the selected tab index; icon collapse/horizontal scrolling remain. Regression asserts surface position follows each selected tab. Device verified Fresh highlight and Fruits content switch.
- Validation: focused address/location, promo, quick tabs, compact header and Send flow suites passed (39 tests); TypeScript and changed-component ESLint passed. Screenshots: /private/tmp/location-overlay-fixed.png and /private/tmp/fresh-fruits-fixed.png.
