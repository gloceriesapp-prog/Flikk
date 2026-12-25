import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import type { FestiveCard, FestivePanel as Panel } from '../../../../../../packages/home-content/festivePanel.js';
import { AppImage as Image } from '../../../components/AppImage';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy, useLanguageRender } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';
import { CategoryCardRow } from '../category-cards/CategoryCardRow';
import { useOpenTarget } from '../category-cards/useOpenTarget';
import { useHeaderPanelColour } from '../header-theme/useHeaderPanelColour';
import { WelcomeTexture } from '../welcome-gifts/WelcomeTexture';

const SIDE = 12, GAP = 10;

// Shown when a card has no picture of its own.
function GiftArt({ size }: { size: number }) {
  return <Svg width={size} height={size} viewBox="0 0 48 48" accessible={false}>
    <Rect x="7" y="20" width="34" height="23" rx="4" fill="#A8D93A" />
    <Rect x="4" y="14" width="40" height="10" rx="3" fill="#C4EC63" />
    <Rect x="21" y="14" width="6" height="29" fill="#FFC531" />
    <Path d="M24 14c-3-9-13-9-11-3 1 3 7 3 11 3Zm0 0c3-9 13-9 11-3-1 3-7 3-11 3Z" fill="#FFC531" />
  </Svg>;
}

// The festive strip and card row sit on the header colour, so they read as one
// piece with the category tabs.
export function FestivePanel({ panel }: { panel: Panel }) {
  useLanguageRender();
  const header = useHeaderPanelColour();
  const { open, canOpen } = useOpenTarget();
  const press = (item: FestiveCard) => {
    const target = { targetType: item.targetType, targetId: item.targetId, targetParentId: item.targetParentId, label: item.title };
    if (canOpen(target)) open(target);
  };
  const cardWidth = Math.round(panel.cardHeight * 1.24);

  return <View testID="home-festive-panel" style={styles.root}>
    <View style={[styles.top, { backgroundColor: header }]}>
      {panel.bannerUrl ? <Image testID="festive-banner" source={{ uri: panel.bannerUrl }} contentFit="cover" style={{ width: '100%', height: panel.bannerHeight }} accessibilityLabel={panel.title} />
        : panel.title ? <View style={[styles.strip, { height: panel.bannerHeight }]}>
          <WelcomeTexture bottom={0} />
          <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit style={styles.stripTitle}>{translateCopy(panel.title)}</Text>
        </View> : null}
      {panel.cardSource === 'categories' ? <CategoryCardRow inPanel /> : panel.cards.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cards}>
        {panel.cards.map((card, index) => <Pressable key={`${index}:${card.title}`} testID={`festive-card-${index}`} accessibilityRole="button" accessibilityLabel={card.title}
          onPress={() => press(card)} style={[styles.card, { width: cardWidth, height: panel.cardHeight }, card.colour ? { backgroundColor: card.colour } : null]}>
          <View style={styles.cardArt}>
            {card.imageUrl ? <Image source={{ uri: card.imageUrl }} contentFit="contain" style={styles.fill} accessible={false} /> : <GiftArt size={Math.round(panel.cardHeight * 0.55)} />}
          </View>
          <Text numberOfLines={2} maxFontSizeMultiplier={1.15} style={styles.cardTitle}>{translateCopy(card.title)}</Text>
        </Pressable>)}
      </ScrollView>}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  root: { backgroundColor: '#FFFFFF' },
  top: { borderBottomLeftRadius: 26, borderBottomRightRadius: 26, overflow: 'hidden', paddingBottom: 14 },
  strip: { justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 },
  stripTitle: { fontFamily: APP_FONT.extrabold, fontSize: 28, lineHeight: 34, color: '#FFE14D', textTransform: 'uppercase', textAlign: 'center' },
  cards: { paddingHorizontal: SIDE, gap: GAP, paddingTop: 6 },
  card: { borderRadius: 13, borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)', backgroundColor: 'rgba(255,255,255,0.1)', overflow: 'hidden', padding: 7 },
  cardTitle: { fontFamily: APP_FONT.bold, fontSize: 11.5, lineHeight: 13.5, color: '#FFFFFF' },
  cardArt: { position: 'absolute', right: 2, bottom: 2, width: '68%', height: '60%', alignItems: 'flex-end', justifyContent: 'flex-end' },
  fill: { width: '100%', height: '100%' },
});
