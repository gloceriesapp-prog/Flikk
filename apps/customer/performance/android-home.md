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
