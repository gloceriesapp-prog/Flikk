# Address details

`AddressFormScreen` owns saving an address after a confirmed map pin. The
`details/` components render a transparent keyboard-aware sheet, Home/Work/Other
choices, floor/other/landmark fields and receiver details with a fixed +91 prefix.
Floor number and Other details are optional. A landmark, a resolved map area, the
receiver's name and a valid Indian mobile are required. Directions and nicknames are
no longer asked; values already saved are kept (changing Home/Work/Other drops an
old nickname). A bare floor is saved as "Floor 2". The cards are dark (`darkCard` in
`theme/tokens.ts`).

`addressDetailsModel` handles existing address hydration, phone normalization,
labels and return navigation. Floor/other details and the exact resolved map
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
