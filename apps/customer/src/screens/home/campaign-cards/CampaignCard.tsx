import { Pressable, StyleSheet, View } from 'react-native';
import type { CampaignCard as Card, CampaignTarget } from '../../../../../../packages/home-content/campaignCards.js';
import { AppImage as Image } from '../../../components/AppImage';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';
import { CARD_PADDING, FOOTER_HEIGHT, TILE_GAP, type campaignLayout } from './campaignLayout';
import { CampaignTile } from './CampaignTile';

interface Props {
  index: number;
  card: Card;
  layout: ReturnType<typeof campaignLayout>;
  onOpen: (target: CampaignTarget, label: string) => void;
}

export function CampaignCard({ index, card, layout, onOpen }: Props) {
  return (
    <View testID={`campaign-card-${index}`} style={[styles.card, { height: layout.height, backgroundColor: card.cardColor }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={translateCopy(card.footer)} onPress={() => onOpen(card, card.footer)}>
        <Image source={{ uri: card.headerImageUrl }} contentFit="cover" style={{ width: '100%', height: layout.header }} />
      </Pressable>
      <View style={styles.tiles}>
        {card.tiles.map((tile, at) => (
          <CampaignTile key={`${at}:${tile.title}`} testID={`campaign-tile-${index}-${at}`} tile={tile} colour={card.textColor}
            width={layout.tileWidth} height={layout.tileHeight} onPress={() => onOpen(tile, tile.title)} />
        ))}
      </View>
      {card.footer ? (
        <Pressable testID={`campaign-footer-${index}`} accessibilityRole="button" onPress={() => onOpen(card, card.footer)} style={styles.footer}>
          <Text numberOfLines={1} maxFontSizeMultiplier={1.15} style={[styles.footerText, { color: card.textColor }]}>{translateCopy(card.footer)}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, overflow: 'hidden' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: TILE_GAP, padding: CARD_PADDING },
  // At the bottom even when a three-tile card sits beside a six-tile one.
  footer: { marginTop: 'auto', height: FOOTER_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  footerText: { fontFamily: APP_FONT.semibold, fontSize: 13 },
});
