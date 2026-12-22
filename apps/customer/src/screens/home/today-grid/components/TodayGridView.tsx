import { useEffect, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { AppImage } from '../../../../components/AppImage';
import type { GridCard, TodayGrid } from '../api';
import { trackImpression } from '../analytics';
import { GAP, HEADER_HEIGHT_SCALE, MARGIN, SIDE, gridMetrics, gridShape } from '../layout';
import { TodayGridBlock } from './TodayGridBlock';
import { TodayCard } from './TodayCard';
import { TodayHero } from './TodayHero';

export const GRID_TITLE = 'Today on Gloceries';

// Keep the uploaded aspect ratio when measuring the compact header.
// Contain preserves the full artwork instead of cropping its title.
const headerRatios = new Map<string, number>();
export function headerRatio(width: number | undefined, height: number | undefined): number | null {
  if (!width || !height) return null;
  const ratio = width / height;
  return Number.isFinite(ratio) && ratio >= 0.5 && ratio <= 20 ? ratio : null;
}

// Presentational: header-coloured bento block, hero + cards in the shape gridShape() picks. Logs one
// impression per card per session.
export function TodayGridView({ grid, headerImageUrl, onTap }: { grid: TodayGrid & { hero: GridCard }; headerImageUrl: string; onTap: (card: GridCard, position: number) => void }) {
  const { width } = useWindowDimensions();
  const { column, cardHeight, heroHeight, rowHeight, wide, inner } = gridMetrics(width);
  const blockWidth = width - MARGIN * 2; // header spans the whole block, no padding around it
  const [measured, setMeasured] = useState<{ uri: string; ratio: number } | null>(null);
  const ratio = measured?.uri === headerImageUrl ? measured.ratio : (headerRatios.get(headerImageUrl) ?? 3);
  const { shape, cards: count } = gridShape(grid.cards.length);
  const cards = grid.cards.slice(0, count);
  const slot = grid.slot ?? '';

  useEffect(() => {
    trackImpression({ cardId: grid.hero.id, slot, position: 0, hero: grid.hero.id });
    cards.forEach((card, index) => trackImpression({ cardId: card.id, slot, position: index + 1, hero: grid.hero.id }));
  }, [grid.hero.id, slot, cards]);

  return (
    <TodayGridBlock testID={`today-grid-${shape}`}>
      {/* Header artwork (admin: Today grid > Header image) runs edge to edge across the top. */}
      {/* Full width, compact: fills edge to edge (a little cropped top and bottom)
          so there are no side bars or empty space above the cards. */}
      <AppImage source={{ uri: headerImageUrl }} accessibilityRole="header" accessibilityLabel={GRID_TITLE} resizeMode="cover" contentPosition="center"
        style={{ width: blockWidth, height: Math.round(blockWidth / ratio * HEADER_HEIGHT_SCALE), marginHorizontal: -SIDE, marginBottom: GAP }} onLoad={(event) => {
          const next = headerRatio(event.source.width, event.source.height);
          if (next && next !== ratio) { headerRatios.set(headerImageUrl, next); setMeasured({ uri: headerImageUrl, ratio: next }); }
        }} />
      {shape === 'hero-only' ? (
        <TodayHero hero={grid.hero} width={inner} height={rowHeight} onPress={() => onTap(grid.hero, 0)} />
      ) : (
        // Cards in a 2x2 on the left, the hero (two rows tall) at the right end.
        <View className="flex-row" style={{ gap: GAP }}>
          <View className="flex-row flex-wrap" style={{ gap: GAP, width: wide }}>
            {cards.map((card, index) => (
              <TodayCard key={card.id} card={card} width={column} height={shape === 'full' ? cardHeight : rowHeight} onPress={() => onTap(card, index + 1)} />
            ))}
          </View>
          <TodayHero hero={grid.hero} width={column} height={shape === 'full' ? heroHeight : rowHeight} onPress={() => onTap(grid.hero, 0)} />
        </View>
      )}
    </TodayGridBlock>
  );
}
