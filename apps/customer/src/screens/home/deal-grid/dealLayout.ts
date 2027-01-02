// Three columns with 12 dp edges and gaps; a small card is a little taller than
// wide, and the tall card is two of them and the gap.
export const DEAL_GAP = 12;

export function dealLayout(screen: number) {
  const content = Math.min(screen, 480);
  const width = Math.floor((content - DEAL_GAP * 4) / 3);
  const small = Math.round(width * 1.15);
  return { content, width, small, tall: small * 2 + DEAL_GAP, banner: Math.round((content - DEAL_GAP * 2) / 4.5) };
}
