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
