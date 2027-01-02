import { Pressable, StyleSheet, View } from 'react-native';
import type { DealTile as Tile } from '../../../../../../packages/home-content/dealGrid.js';
import { AppImage as Image } from '../../../components/AppImage';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';

import { CardShine } from './CardShine';

interface Props { testID: string; tile: Tile; width: number; height: number; cardColor: string; textColor: string; onPress: () => void }

// Badge tab on top, title, then the products along the bottom.
export function DealTile({ testID, tile, width, height, cardColor, textColor, onPress }: Props) {
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={translateCopy(tile.title)} onPress={onPress}
      style={[styles.card, { width, height, backgroundColor: cardColor }]}>
      <CardShine colour={cardColor} />
      {tile.badge ? (
        <View style={styles.badge}>
          {tile.badgeLead ? <Text maxFontSizeMultiplier={1} style={styles.lead}>{translateCopy(tile.badgeLead)}</Text> : null}
          <Text maxFontSizeMultiplier={1} style={styles.value}>{translateCopy(tile.badge)}</Text>
        </View>
      ) : null}
      <Text numberOfLines={2} maxFontSizeMultiplier={1.1} style={[styles.title, { color: textColor }]}>{translateCopy(tile.title)}</Text>
      <Image source={{ uri: tile.imageUrl }} contentFit="contain" contentPosition="bottom" style={styles.picture} accessible={false} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', overflow: 'hidden', alignItems: 'center' },
  badge: { flexDirection: 'row', overflow: 'hidden', borderBottomLeftRadius: 8, borderBottomRightRadius: 8, backgroundColor: '#2F2F2F' },
  lead: { fontFamily: APP_FONT.bold, fontSize: 9, lineHeight: 17, color: '#FFFFFF', paddingHorizontal: 5 },
  value: { fontFamily: APP_FONT.extrabold, fontSize: 9, lineHeight: 17, color: '#101C10', backgroundColor: '#FFF6DA', paddingHorizontal: 5 },
  title: { fontFamily: APP_FONT.bold, fontSize: 12, lineHeight: 14, textAlign: 'center', marginTop: 5, paddingHorizontal: 5 },
  picture: { flex: 1, alignSelf: 'stretch', marginTop: 2 },
});
