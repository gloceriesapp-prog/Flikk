import { cartPreviewTileMetrics } from '../src/screens/home/products/image-area/notchedCardGeometry';

// Reference tile: 183 x 239 px, ~26 px continuous corners, 53 px add box inset 15/13 px.
it('scales the cart tile from its width like the reference design', () => {
  const tile = cartPreviewTileMetrics(183);
  expect(Math.round(tile.height)).toBe(238);
  expect(tile).toMatchObject({ radius: 26, add: 53, right: 15, bottom: 13 });
  expect(cartPreviewTileMetrics(80).add).toBe(28); // never smaller than 28dp
});
