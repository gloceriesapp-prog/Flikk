// Stable section identities keep the artwork attached when Admin titles change.
const artwork = {
  'section-7f8b6c4e-dba6-423a-9c86-c0ab76c894b4': 'chicken',
  'section-df2b81ae-8f89-4103-b5a9-19d648b5f416': 'boat',
  'section-80688108-ac12-43ba-9ab2-247e40182db0': 'eggs',
};
export function nonVegBandArtwork(sectionId) { return artwork[sectionId]; }
