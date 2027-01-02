import { Pressable, StyleSheet } from 'react-native';
import type { CampaignTile as Tile } from '../../../../../../packages/home-content/campaignCards.js';
import { AppImage as Image } from '../../../components/AppImage';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';

interface Props { testID: string; tile: Tile; colour: string; width: number; height: number; onPress: () => void }

// Title top left, product picture along the bottom.
export function CampaignTile({ testID, tile, colour, width, height, onPress }: Props) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={translateCopy(tile.title)} onPress={onPress} style={[styles.tile, { width, height }]}>
      <Text numberOfLines={2} maxFontSizeMultiplier={1.15} style={[styles.title, { color: colour }]}>{translateCopy(tile.title)}</Text>
      <Image source={{ uri: tile.imageUrl }} contentFit="contain" style={styles.picture} accessible={false} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.045)', padding: 6, overflow: 'hidden' },
  title: { fontFamily: APP_FONT.bold, fontSize: 11.5, lineHeight: 14 },
  picture: { flex: 1, marginTop: 2 },
});
