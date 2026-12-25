import { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { AppImage } from '../../../../components/AppImage';
import type { GridCard, TodayGrid } from '../api';
import { HEADER_HEIGHT_SCALE, MARGIN } from '../layout';
import { BentoCarousel } from '../carousel/BentoCarousel';
import { useCardsWithContent } from '../carousel/useCardsWithContent';

export const GRID_TITLE = 'Today on Gloceries';
// Preserve the Admin upload and renderer for a future header design.
export const BENTO_HEADER_ENABLED = false;

// Keep the uploaded aspect ratio when measuring the compact header.
// Contain preserves the full artwork instead of cropping its title.
const headerRatios = new Map<string, number>();
export function headerRatio(width: number | undefined, height: number | undefined): number | null {
  if (!width || !height) return null;
  const ratio = width / height;
  return Number.isFinite(ratio) && ratio >= 0.5 && ratio <= 20 ? ratio : null;
}

// Keep Admin header artwork and schedule; only the five-card presentation changes.
export function TodayGridView({ grid, headerImageUrl, onTap }: { grid: TodayGrid & { hero: GridCard }; headerImageUrl: string; onTap: (card: GridCard, position: number) => void }) {
  const { width } = useWindowDimensions();
  const blockWidth = width - MARGIN * 2;
  const [measured, setMeasured] = useState<{ uri: string; ratio: number } | null>(null);
  const ratio = measured?.uri === headerImageUrl ? measured.ratio : (headerRatios.get(headerImageUrl) ?? 3);
  const cards = useCardsWithContent([grid.hero, ...grid.cards.filter(card => card.id !== grid.hero.id)].slice(0, 5), grid.slot ?? '');
  if (!cards.length) return null;
  return <View style={{ backgroundColor: '#FFFFFF' }}>
    {BENTO_HEADER_ENABLED && <AppImage source={{ uri: headerImageUrl }} accessibilityRole="header" accessibilityLabel={GRID_TITLE} resizeMode="cover" contentPosition="center"
      style={{ width: blockWidth, height: Math.round(blockWidth / ratio * HEADER_HEIGHT_SCALE) }} onLoad={event => {
        const next = headerRatio(event.source.width, event.source.height);
        if (next && next !== ratio) { headerRatios.set(headerImageUrl, next); setMeasured({ uri: headerImageUrl, ratio: next }); }
      }} />}
    <BentoCarousel key={`${grid.slot}:${width}:${cards.map(card=>card.id).join(',')}`} cards={cards} slot={grid.slot??''} width={width} onTap={onTap} />
  </View>;
}
