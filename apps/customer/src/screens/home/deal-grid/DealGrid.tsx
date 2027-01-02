import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import type { DealGrid as Grid, DealTile as Tile } from '../../../../../../packages/home-content/dealGrid.js';
import { AppImage as Image } from '../../../components/AppImage';
import { useLanguageRender } from '../../../features/language/translate';
import { useCampaignTintStore } from '../campaign-cards/campaignTintStore';
import { useOpenTarget } from '../category-cards/useOpenTarget';
import { BlockCurve, SunRays } from './BlockArt';
import { DEAL_GAP, dealLayout } from './dealLayout';
import { DealTile } from './DealTile';
import { TallDealCard } from './TallDealCard';
import { useDealProducts } from './useDealProducts';
import { useTicker } from './useTicker';

const BANNER_MS = 3000;

export function DealGrid({ grid }: { grid: Grid }) {
  useLanguageRender();
  const { width: screen } = useWindowDimensions();
  const layout = dealLayout(screen);
  const products = useDealProducts(grid.products.map(product => product.id));
  const banners = grid.bannerImages;
  const banner = banners[useTicker(banners.length, BANNER_MS) % Math.max(1, banners.length)];
  const { open, canOpen } = useOpenTarget();
  const press = (tile: Tile) => {
    const target = { targetType: tile.targetType, targetId: tile.targetId, targetParentId: tile.targetParentId, label: tile.title };
    if (canOpen(target)) open(target);
  };
  // One steady colour above: drop any sliding cards' colour layers.
  useEffect(() => { useCampaignTintStore.setState({ row: null, front: 0 }); }, []);

  const tile = (at: number) => (
    <DealTile key={at} testID={`deal-tile-${at}`} tile={grid.tiles[at]!} width={layout.width} height={layout.small}
      cardColor={grid.cardColor} textColor={grid.textColor} onPress={() => press(grid.tiles[at]!)} />
  );

  return (
    <View testID="home-deal-grid">
    <View style={[styles.root, { backgroundColor: grid.backgroundColor }]}>
      <SunRays width={screen} height={layout.tall + DEAL_GAP * 2 + (banner ? layout.banner + DEAL_GAP : 0)} />
      <View style={[styles.content, { width: layout.content }]}>
        {banner ? <Image testID="deal-banner" source={{ uri: banner }} contentFit="contain" transition={250} style={{ height: layout.banner }} accessible={false} /> : null}
        <View style={styles.row}>
          <TallDealCard title={grid.tallTitle} products={products} width={layout.width} height={layout.tall} cardColor={grid.cardColor} textColor={grid.textColor} />
          <View style={styles.column}>{tile(0)}{tile(2)}</View>
          <View style={styles.column}>{tile(1)}{tile(3)}</View>
        </View>
      </View>
    </View>
      <BlockCurve width={screen} colour={grid.backgroundColor} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', overflow: 'hidden' },
  content: { padding: DEAL_GAP, gap: DEAL_GAP },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  column: { gap: DEAL_GAP },
});
