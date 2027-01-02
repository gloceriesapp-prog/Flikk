import { HORIZONTAL_PRODUCT_CARD_GAP as GAP, horizontalProductCardWidth } from '../src/screens/home/products/horizontalProductLayout';

// 320, 360, 393, 412 and 430 dp cover the Android and iPhone widths in use.
test.each([320, 360, 393, 412, 430])('shows three cards and part of the fourth at %i dp', (screen) => {
  const card = horizontalProductCardWidth(screen);
  const fourth = screen - 16 - 3 * card - 3 * GAP;
  expect(fourth).toBeGreaterThanOrEqual(15);
  expect(fourth).toBeLessThan(card / 2);
});
