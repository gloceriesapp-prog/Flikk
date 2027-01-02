// Sizes for one screen width, measured from the reference on a 360 dp phone:
// a card 78% wide, its header 3.5:1, then three tiles to a row.
export const CARD_PADDING = 8;
export const TILE_GAP = 8;
export const FOOTER_HEIGHT = 36;

export function campaignLayout(screen: number, tilesPerCard: number) {
  // Tablets keep a phone-sized card instead of a huge one.
  const width = Math.round(Math.min(screen, 480) * 0.78);
  const header = Math.round(width / 3.5);
  const tileWidth = Math.floor((width - CARD_PADDING * 2 - TILE_GAP * 2) / 3);
  const tileHeight = Math.round(tileWidth * 1.14);
  const rows = Math.ceil(tilesPerCard / 3);
  const height = header + CARD_PADDING * 2 + rows * tileHeight + (rows - 1) * TILE_GAP + FOOTER_HEIGHT;
  return { width, height, header, tileWidth, tileHeight };
}
