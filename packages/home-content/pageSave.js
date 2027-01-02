// Saving one quick category page from admin's Page builder: its card rows and
// its block order, without touching any other page.
import { writePageLayoutToCopy } from './pageLayout.js';
import { readSlidingBanners, writeSlidingBannersToCopy } from './slidingBanners.js';

export function savePageToCopy(baseCopy, screen, layout, rows) {
  if (!Array.isArray(rows)) throw new Error('Invalid rows.');
  if (!screen || screen === 'all') throw new Error('Choose a page.');
  const others = readSlidingBanners(baseCopy).filter((row) => row.screen !== screen);
  const saved = writeSlidingBannersToCopy(baseCopy, [...others, ...rows.map((row) => ({ ...row, screen }))]);
  return { copy: writePageLayoutToCopy(saved.copy, screen, layout), rows: saved.rows.filter((row) => row.screen === screen) };
}
