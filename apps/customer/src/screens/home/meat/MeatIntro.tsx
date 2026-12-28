import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { APP_FONT } from '../../../theme/fonts';
import type { AppStackParamList } from '../../../navigation/types';
import { TallCard, tallCardSize } from '../sliding-banners/TallCard';
import { CardScroller } from '../sliding-banners/TallCardRow';
import type { MeatGroupKey } from './meatGroups';
import { useMeatGroups } from './useMeatGroups';

type Nav = NativeStackNavigationProp<AppStackParamList>;
const TILE_COLORS: Record<MeatGroupKey, [string, string]> = {
  fish: ['#6DB6F2', '#2E86DE'],
  chicken: ['#3F6FE3', '#1B3FA6'],
  masalas: ['#5CCB82', '#24984F'],
};

const EXTRA_COLORS: [string, string][] = [['#FF9A5A', '#D9541E'], ['#B45C7A', '#7A2547']];

function Chevron({ color }: { color: string }) {
  return <Svg width={12} height={12} viewBox="0 0 24 24" fill="none"><Path d="m9 5 7 7-7 7" stroke={color} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" /></Svg>;
}

// Fish & Seafood, Chicken & Eggs and Masalas open their own pages; the cards
// after them open one subcategory. A tile with nothing in the delivery area is hidden once counts arrive. A tall
// card row saved in admin for this tab takes their place (useSlidingBanners).
export function MeatCategoryTiles() {
  const navigation = useNavigation<Nav>();
  const { width } = useWindowDimensions();
  const meat = useMeatGroups();
  const groups = meat.groups.filter(group => group.count !== 0);
  const size = tallCardSize(width);
  const cards = [
    ...groups.map(group => ({ key: group.key, title: group.title, imageUrl: group.imageUrl, colours: TILE_COLORS[group.key],
      onPress: () => navigation.navigate('MeatGroup', { group: group.key }) })),
    ...meat.extras.map((extra, index) => ({ key: extra.id, title: extra.title, imageUrl: extra.imageUrl, colours: EXTRA_COLORS[index % EXTRA_COLORS.length]!,
      onPress: () => navigation.navigate('CategoryDetail', { categoryId: extra.pageId, subcategoryId: extra.id, label: extra.title }) })),
  ];
  if (!cards.length) return null;
  return <CardScroller testID="meat-category-cards" count={cards.length}>
    {cards.map(card => (
      <TallCard key={card.key} testID={`meat-group-${card.key}`} width={size.width} height={size.height}
        card={{ title: card.title, imageUrl: card.imageUrl ?? '', bgFrom: card.colours[0], bgTo: card.colours[1] }}
        onPress={card.onPress} />
    ))}
  </CardScroller>;
}

function Ticket({ icon, badge, title, detail, onPress }: { icon: string; badge?: string; title: string; detail: string; onPress?: () => void }) {
  const { width } = useWindowDimensions();
  // Match the compact notched-ticket proportions so the next card peeks in on the right.
  const cardWidth = Math.min(Math.round(width * 0.78), 308);
  return <Pressable disabled={!onPress} onPress={onPress} accessibilityRole={onPress ? 'button' : undefined}
    accessibilityLabel={[badge, title, detail].filter(Boolean).join('. ')} style={[styles.ticket, { width: cardWidth }]}>
    <View pointerEvents="none" style={[styles.notch, styles.notchLeft]} />
    <View pointerEvents="none" style={[styles.notch, styles.notchRight]} />
    <View style={styles.icon}><Text style={styles.iconText}>{icon}</Text></View>
    <View style={styles.ticketBody}>
      <Text numberOfLines={2} style={styles.ticketTitle}>{title}</Text>
      <Text numberOfLines={2} style={styles.ticketDetail}>
        {badge ? <Text style={styles.badgeInline}>{badge} · </Text> : null}
        {detail}
      </Text>
    </View>
    {onPress ? <Chevron color="#4B5563" /> : null}
  </Pressable>;
}

export function MeatTrustCards() {
  const navigation = useNavigation<Nav>();
  const { width } = useWindowDimensions();
  const snapWidth = Math.min(Math.round(width * 0.78), 308) + 12;
  return <ScrollView horizontal showsHorizontalScrollIndicator={false}
    decelerationRate="fast" snapToInterval={snapWidth} snapToAlignment="start"
    contentContainerStyle={styles.tickets}>
    <Ticket icon="🐟" badge="Arrived today" title="Fresh catch, every morning"
      detail="Off the boats at Malpe harbour · arrived 6:40 am" onPress={() => navigation.navigate('MeatGroup', { group: 'fish' })} />
    <Ticket icon="⚖️" title="You pay for the actual weight"
      detail="Weighed at the shop · if it weighs less, we refund the difference" />
  </ScrollView>;
}

const styles = StyleSheet.create({
  tickets: { gap: 12, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4 },
  ticket: {
    height: 82,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingLeft: 18,
    paddingRight: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#D6E6FC',
    backgroundColor: '#EEF5FF',
    overflow: 'hidden',
  },
  // Semicircular ticket cutouts along both edges; outer halves clip cleanly.
  notch: {
    position: 'absolute',
    top: '50%',
    marginTop: -10,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D6E6FC',
    backgroundColor: '#FFFFFF',
  },
  notchLeft: { left: -11 },
  notchRight: { right: -11 },
  icon: {
    width: 50,
    height: 50,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  iconText: { fontSize: 26, lineHeight: 32 },
  ticketBody: { flex: 1, minWidth: 0, gap: 2, justifyContent: 'center' },
  badgeInline: { color: '#1E7A3B', fontFamily: APP_FONT.bold, fontSize: 11.5, lineHeight: 15 },
  ticketTitle: { fontFamily: APP_FONT.bold, fontSize: 15, lineHeight: 18.5, letterSpacing: -0.2, color: '#111827' },
  ticketDetail: { fontFamily: APP_FONT.regular, fontSize: 12, lineHeight: 15.5, color: '#525B66' },
});
