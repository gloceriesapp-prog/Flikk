import { cartPreviewTileMetrics } from '../src/screens/home/products/image-area/notchedCardGeometry';

// Portrait photo area keeps the existing corners and action-button dimensions.
it('scales the portrait tile and preserves the action-button insets', () => {
  const tile = cartPreviewTileMetrics(183);
  expect(Math.round(tile.height)).toBe(229);
  expect(tile).toMatchObject({ radius: 26, add: 53, right: 15, bottom: 13 });
  expect(cartPreviewTileMetrics(80).add).toBe(28); // never smaller than 28dp
});
