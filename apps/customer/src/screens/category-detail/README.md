# Category browsing

The shopper directory has eight pages with the exact sidebar names documented in `docs/catalogue/eight-shopper-pages.md`. These group the existing accounting categories without modifying products, prices or commissions. All is first. Named sidebar groups are shown even with one or two items; empty groups are visible but disabled. The former eight/three chip thresholds do not apply to these explicit shopper pages.

The white category header sits above the image-and-text sidebar and two-column virtualized product grid. Admin artwork is reused, with existing icons and image placeholders as fallbacks. Sidebar and products scroll independently; bottom padding follows the cart/navigation chrome. Pink indicates the selected group.

Selecting a group filters the same screen. Direct and legacy subgroup links retain their selected query while labels load; removed groups fall back to All. The product API applies sorting and filters before stable cursor pagination, and query keys include delivery coordinates and grouped-sidebar version. Cached lists stay visible on revisits and refresh failures; failed next pages expose a retry control.

Existing product cards, pack pickers, stock checks, cart controls and checkout are reused. ₹1 and photo-pending selected products remain visible as explicitly requested. The backend accounts for every published item before computing sidebar counts, independently of the loaded product page.


Sidebar requests must include the selected delivery pin. The shared API client
scopes both /categories/:id/products and /categories/:id/subcategories and
rejects results if the pin changes mid-request. The sidebar query version was
bumped to discard previously cached empty responses. Sidebar geometry remains
reserved with placeholders during its first request.

Automatic Home category tiles resolve the eight-page directory using each
page’s source_categories rather than comparing the shortened display label to
the old accounting name. Saved product subcategory IDs match the legacy_ids
returned on grouped sidebar rows. A single resolved parent delegates to the
standard category browser with Sort/Filters enabled.

Regression tests exercise the real API-client wrapper, Home-tile resolution,
legacy assignment matching, sidebar selection and direct subgroup links.


Development uses EXPO_PUBLIC_API_URL from .env.development.local, which takes
precedence over .env.local. Keep its API address reachable from the physical
phone and enable EXPO_PUBLIC_API_FOLLOW_METRO_HOST when Metro and Express run
on the same Mac. Avoid a second localhost override: localhost on a physical
phone refers to the phone itself. Release builds retain the hosted API from
the release environment; the grouped backend still needs normal deployment.
