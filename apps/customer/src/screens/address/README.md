# Address details

`AddressFormScreen` owns saving an address after a confirmed map pin. The
`details/` components render a transparent keyboard-aware sheet, Home/Work/Other
choices, apartment/building fields and receiver details with a fixed +91 prefix.
Landmark, directions, nickname and last name are optional. At least one house or
building field, a resolved map area, first name and valid Indian mobile are required.

`addressDetailsModel` handles existing address hydration, phone normalization,
labels and return navigation. Apartment/building and the exact resolved map
address compose the existing `line1`; the original map address also remains in
`map_address`. Directions preserve existing delivery instruction choices on edit.
No synthetic place names or map images are inserted.

Save uses the existing owned-address API. A new address becomes default in the
same server transaction. Its returned row updates the address cache and the
selected delivery pin before returning to the originating Cart, Home or address
book. A retry after local pin persistence failure updates the already-created
row rather than creating a duplicate. A ref prevents duplicate submission.
Account-prefill responses cannot overwrite receiver fields the user has edited.

Map confirmation reuses a saved address at the same exact pin. Cart continues to
match saved addresses within the existing 20 m tolerance; it never reuses an
address merely because the city or display label matches. New unmatched pins
require the details sheet before checkout. Editing the map from the sheet pops
back to the existing form with its draft fields intact.
