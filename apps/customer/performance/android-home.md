# Android Home rendering

Measured on the connected CPH2381 (Android 14), local development customer app,
React Native 0.86.3 / React 19.2.3, using agent-device React DevTools profiling.
These are development React commit durations, not release FPS or total tap latency.
Accessibility snapshot settle times include automation overhead and rotating search
placeholders; they are not used as app latency measurements.

## Observed problem

A Udupi-to-Gloceries switch mounted 3,676 components in one commit: 1,663 ms,
3,813 rendered components, including 28 product cards. Across the baseline trace,
228 product-card updates received new product objects despite unchanged data.
Managed categories were a single list item containing every section, which bypassed
the outer list's virtualization. All-tab feed observers also stayed mounted when
another mode/category was displayed.

## Changes

- Keep switch selection and header updates urgent; defer expensive browse content
  with React's interruptible rendering. A newer selection supersedes pending work.
- Mount All-tab observers only in the All feed. Keep their cached queries available
  for return navigation and avoid background preview warming in other modes.
- Expose published managed sections as separate rows in the existing single vertical
  virtualizer. Render one section per batch, with a three-viewport render window.
- Preserve store/product identities through memoized mapping and React Query's
  structurally shared combined results. Real inventory changes still propagate.
- Stabilize derived product/image props and memoize the measured expensive gallery.
  Preserve cart, variant, availability, gallery and navigation behavior.

## Follow-up measurements

In a repeat trace containing both directions, the return-to-Gloceries selection
commit took 221 ms (295 rendered, 133 mounted), followed by individual batches;
the largest return shelf batch took 358 ms (499 mounted). The earlier 1,663 ms
bulk mount was eliminated. The worst commit in this complete follow-up was 775 ms
at startup, mounting category tiles, not the return switch. These runs differ in
length; their aggregate render totals are deliberately not compared.

An additional narrow Udupi-to-Fresh-return trace had a worst commit of 483 ms.
Development overhead remains substantial; this is not a claim of constant 60 FPS.
A release-build frame trace is still needed before making a release performance SLA.
Large individual admin-configured grids can remain expensive as one section.

## Validation

- Physical Android: Gloceries -> Udupi -> Gloceries, Fresh category, Fresh -> Udupi
  -> Fresh. Correct selected states/content and original appearance confirmed.
- ETA and High demand remain on the same line on this phone.
- React DevTools: no mounted component render errors/warnings.
- Focused tests cover published ordering/visibility, lazily exposed section rows,
  unchanged query references plus real stock updates, cart controls, flavour picker,
  and header transitions. TypeScript and targeted ESLint checks pass.

Continue this workflow for future shelves: profile the actual interaction, keep
expensive content below an interruptible boundary, and virtualize by real sections
rather than wrapping a whole catalogue in one list item. Avoid adding speculative
memoization without a recorded rerender problem.

## Quick-category follow-up

The first pass left a separate All-to-Fresh interaction problem. A warm-cache tap
rendered 857 components in the old feed before the new category appeared (502 ms).
`useHomeTabs` recreated merged tab objects on every render and `useCopyText`
returned a new callback. Both invalidated otherwise memoized/deferred inputs.

The follow-up preserves those identities until real server data changes, memoizes
the category header, and gives horizontal product shelves their own horizontal
virtualizer (four initial cards, one per subsequent batch, three-viewport window).
The rail also supplies its exact width through a layout context, eliminating the
per-card measurement render before mounting the SVG gallery. Standalone/grid cards
keep the existing measured-width fallback. No stock or cart rules changed.

Repeat All-to-Fresh trace on the same phone: selection commit 137 ms / 209 components,
versus 502 ms / 857 components. The previous pair of product/image commits (316 ms
then 460 ms in the intermediate run) became a 416 ms initial card batch followed by
a 198 ms section batch. This still contains development/profiler overhead and is
not a zero-jank or every-device guarantee. Native release frame validation remains
necessary before setting a universal performance target.

Tests additionally verify stable tab/copy identities while admin edits still update,
and that a 40-product horizontal shelf mounts the first visible cards, reaches its
last product by scrolling, and keeps the correct product action identity. The full
focused set has 24 passing tests. TypeScript and targeted ESLint pass.

During verification the USB reverse rule disappeared, leaving the app disconnected
from Metro. Restored tcp:8081 forwarding and confirmed the local Bridgeless runtime
reconnected before the final trace and screenshot. No authentication data was read.

## Header motion and Android control parity

A further physical-device check reproduced the header problem: the shared shell
was shrinking header siblings of the list, changing the scroll viewport. The search
row also remained pinned. A category tap reset the shared offset before the newly
selected feed mounted, so the visible tint/collapse state could disagree with the
native list's position while React was still switching content.

Home now uses a measured header overlay plus a matching list spacer. The overlay
translates on the UI thread; it never resizes the list viewport during scrolling.
Only the category row is sticky. Delivery, mode switch and search scroll away
as one block. Store and dedicated category page headers retain their own layouts.
The shared scroll offset resets with the new feed's mount, not ahead of it. The
spacer uses the animated tint too, avoiding a fractional-layout white seam.

The blue product control uses shared cross-platform plus/minus geometry, explicit
quantity font metrics (no Android font padding), reduced-motion-aware press feedback
and synchronized 180 ms easing for the pill and image notch. Stock, cart identity,
pack selection and price logic are unchanged.

Validation: on CPH2381, captured expanded / collapsed / small-reverse-scroll states;
only the category row stayed pinned. Confirmed Fresh green, Dairy blue and Udupi
red backgrounds. Added one MTR Coriander Powder, observed the quantity pill and
floating cart, then removed that test item to restore the cart. Physical iOS parity
has not been inspected in this run; both platforms use the same shared control.
The full customer run passed 139 suites / 658 tests; the new header and quantity
checks also passed (2 suites / 5 tests). TypeScript and targeted ESLint passed.
No new zero-jank/every-device or release-FPS claim is made. Repeated USB disconnects
interrupted the additional React profiler connection; restored forwarding and
restarted only the local customer app to ensure the final source loaded.

## Final loading and navigation checks

Managed categories no longer block their entire published layout on all nearby
inventory requests. Configured artwork/categories can render immediately, loaded
products appear while another shop is pending, and empty shelves continue to show
their loading state. A pending request does not falsely mark a shelf unavailable.
The measured Home spacer remains available while another route is open so returning
Home does not change its saved list geometry.

Final targeted checks passed: TypeScript, ESLint, and 11 tests covering partial shop
loading, pending empty shelves, inventory updates, header motion and quantity
controls. The earlier complete run passed 139 suites / 658 tests. After the
interruption, the Mac detected no Android device; final on-device reload requires
the phone to be reconnected. The previous physical-device checks remain documented
above; there is no new release-FPS measurement.

## Image look-ahead loading

Images previously relied mostly on a native request after their section mounted.
Home now supplies lazy image metadata to the vertical virtualizer: its next three
rows can warm their actual configured artwork and selected product covers before
mounting. Shared horizontal product rails warm their next six covers; visible
galleries warm only their next two adjacent photos. No inventory query, price,
stock, selection or cart rule changes.

One disk-only prefetch queue shares duplicate requests, allows two active downloads,
caps each scope at 16 URLs and pending work at 32, and remembers at most 256 results.
Upcoming covers precede secondary gallery photos. Scrolling replaces pending
windows; unmount, hidden Home and background state stop scheduling that work.
The two already active downloads may finish because expo-image does not expose a
prefetch cancellation handle. Failed warming does not mark an image loaded and can
retry after a short cooldown. Visible native image requests receive high priority;
offscreen requests stay low. Early resizing and native memory/disk cache remain.
Startup warming also uses disk rather than decoding six full-size images eagerly.

Validation: all 143 customer suites / 669 tests pass, including unmounted-row
look-ahead, queue bounds, duplicate sharing, stale-window removal, failure retry,
cover priority, selected-artwork matching and existing image/cart/variant flows.
TypeScript and targeted ESLint pass. Reloaded Metro's Flikk-local checkout on the
connected CPH2381, verified Fresh product images and category artwork during
scrolling and the category-only pinned header. Runtime inspection reported no
mounted-component rendering errors or warnings. The existing Potato cart item was
preserved. Screenshots are in /private/tmp/flikk-image-lookahead-*.png for this run.

This is functional/device verification, not a cold-network latency benchmark or
release-FPS claim. Fast flings and first-time large downloads can still outrun the
bounded look-ahead window; no cache was cleared or user data reset for testing.
Relevant native APIs: https://docs.expo.dev/versions/latest/sdk/image/.

## Sticky search and categories

Updated the requested scroll behaviour: Home's search/New for you sheet and
category tabs now form one sticky list row. Mode, delivery and location remain
in the measured translating header, keeping the viewport fixed. The shared search
sheet retains its 28px top corners over the animated header tint, so its curved
edges remain visible while pinned. Udupi pins search without introducing category
tabs there. Store retains its existing header composition.

TypeScript, targeted ESLint and six suites / ten tests passed. On CPH2381,
verified search and categories remain together while scrolling, with the top
corners intact. Screenshot: /private/tmp/flikk-sticky-search-categories.png.
The absolute header overlay also collapses its hit area with its translation;
otherwise Android intercepted search taps in the empty clipped header window.
Verified the pinned search opens the dedicated Search screen and keyboard.
The regression test covers partial collapse, a zero-height collapsed hit area
and small reverse scrolls. The list viewport itself never resizes.
