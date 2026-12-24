import { tileStripTarget } from '../src/screens/home/app-tiles/useTileCollapse';

describe('Home tile strip', () => {
  it('folds once the delivery row is gone and opens again only near the top', () => {
    expect(tileStripTarget(0, false, 56)).toBe(false);
    expect(tileStripTarget(40, false, 56)).toBe(false);
    expect(tileStripTarget(56, false, 56)).toBe(true);
    // Scrolling back up a little keeps the pills, so it never flickers.
    expect(tileStripTarget(30, true, 56)).toBe(true);
    expect(tileStripTarget(5, true, 56)).toBe(false);
  });
});
