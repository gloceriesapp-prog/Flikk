import { useNearbyGroceryInventory } from '../../groceries/useNearbyGroceryInventory';
import { mapApiProduct } from '../../../../api/products';
import { bentoLoopItems } from '../carousel/carouselLayout';
import { useBentoCarousel } from '../carousel/useBentoCarousel';
import { SnackMosaic } from './SnackMosaic';
import { BentoHeaderArtwork } from './BentoHeaderArtwork';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../../../navigation/types';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { AppImage } from '../../../../components/AppImage';
import { IconlyChevronRight } from '../../../../components/icons/iconly';
import { APP_FONT } from '../../../../theme/fonts';
import { fetchPublicCatalogue } from '../../../../api/catalogue';
import { useLocationStore } from '../../../../store/useLocationStore';
import { useHomeTabs } from '../../data/useHomeTabs';
import { useCategorySections } from '../../../../components/CategorySections/useCategorySections';
import type { Product } from '../../products/types';
import { BentoProductRow } from '../carousel/BentoProductRow';
import { CURATED_CARDS, curatedProducts, type CuratedCard } from './curatedCards';
import { HOME_HEADER_BACKGROUND } from '../../header-theme/homeHeaderPalette';

// Fixed editorial panels, not the time-of-day grid. No timers or automatic
// movement: the published schedule remains intact in ScheduledTodayGridSection.
export function CuratedBentoSection() {
  const { width } = useWindowDimensions();
  const location = useLocationStore(s => s.location);
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const tabs = useHomeTabs();
  const categories = useCategorySections();
  const fresh = useNearbyGroceryInventory('fresh', tabs.data.some(tab => tab.contentKey === 'fresh'));
  const seafood = useNearbyGroceryInventory('meat', tabs.data.some(tab => tab.contentKey === 'meat')); 
  const query = useQuery({ queryKey: ['home', 'curated-bento', location?.latitude, location?.longitude], queryFn: fetchPublicCatalogue, enabled: !!location, staleTime: 120_000, gcTime: 30 * 60_000, refetchOnMount: state => state.state.isInvalidated, refetchOnWindowFocus: false, refetchOnReconnect: false });
  const groups = useMemo(() => {
    const products = [...new Map([...(query.data ?? []), ...fresh.visibleProducts.map(mapApiProduct), ...seafood.visibleProducts.map(mapApiProduct)].map(product => [product.id, product])).values()];
    return CURATED_CARDS.map(card => ({ card, products: curatedProducts(card.id, products) }));
  }, [query.data, fresh.visibleProducts, seafood.visibleProducts]);
  const panelWidth = Math.min(310, Math.round(width * 0.77));
  const step = panelWidth + 14;
  const { ref, initialOffset, settle, active } = useBentoCarousel(groups.length, step, false);
  const loop = bentoLoopItems(groups);
  const open = (card: CuratedCard, products: Product[]) => {
    const tab = tabs.data.find(t => card.id === 'produce' ? t.contentKey === 'fresh' : card.id === 'seafood' ? /^(fish|seafood)$/i.test(t.name) : false);
    if (tab) return navigation.navigate('HomeCategory', { tabId: tab.id });
    const category = categories.data?.flatMap(section => section.categories).find(c => (
      card.id === 'games' ? /card|games|toys/i : card.id === 'snacks' ? /snack|namkeen|namkin/i : /fish|seafood/i
    ).test(c.name));
    if (category) return navigation.navigate('CategoryDetail', { categoryId: category.id, label: category.name });
    navigation.navigate('HomeSectionCollection', { title: card.title, products, showDiscountBadge: true });
  };
  return <View testID="curated-bento" style={styles.root}>
    {/* The header green carries on behind the top of the panels, then white. */}
    <View testID="curated-bento-header-continuation" pointerEvents="none" style={[StyleSheet.absoluteFill, { bottom: '45%', backgroundColor: HOME_HEADER_BACKGROUND }]} />
    <BentoHeaderArtwork width={width} />
    <ScrollView ref={ref} contentOffset={{ x: initialOffset, y: 0 }} horizontal showsHorizontalScrollIndicator={false} snapToInterval={step} decelerationRate="fast" disableIntervalMomentum bounces={false}
      onMomentumScrollEnd={event => settle(event.nativeEvent.contentOffset.x)}
      contentContainerStyle={[styles.rail, { paddingHorizontal: (width - panelWidth) / 2 }]}>
      {loop.map(({ item: { card, products }, index, duplicate }, physical) => <View key={`${physical}:${card.id}`} testID={duplicate ? undefined : `curated-bento-${card.id}`} accessibilityElementsHidden={duplicate || index !== active} importantForAccessibility={duplicate || index !== active ? 'no-hide-descendants' : 'auto'} style={[styles.panel, { width: panelWidth, backgroundColor: card.background }]}>
        <View pointerEvents="none" style={styles.glow} />
        <View style={styles.heading}>
          <Text accessible={false} style={styles.headerSymbol}>{card.symbol}</Text>
          <View style={styles.headingText}><Text style={[styles.title, { color: card.ink }]}>{card.title}</Text>
            <Text style={[styles.subtitle, { color: card.ink }]}>{card.subtitle}</Text></View>
          <Text accessible={false} style={[styles.sparkle, { color: card.ink }]}>✦</Text>
        </View>
        <View style={styles.body}>
          {card.id === 'snacks' ? <SnackMosaic products={products} loading={query.isPending && !!location} onExplore={() => open(card, products)} />
            : card.mode === 'list' && products.length ? products.slice(0, 3).map(product => <BentoProductRow key={product.id} product={product} appearance="light" cartStyle={card.id === 'produce' ? 'app' : undefined} onOverlayChange={() => {}} />)
            : (query.isPending || (card.id === 'produce' && fresh.isLoading) || (card.id === 'seafood' && seafood.isLoading)) && location ? [0, 1, 2].map(i => <View key={i} style={styles.skeleton} />)
            : <Poster card={card} products={products.slice(0, 3)} onPress={() => open(card, products)} />}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={`Explore ${card.title}`} onPress={() => open(card, products)} hitSlop={4}
          style={({ pressed }) => [styles.button, pressed && { backgroundColor: '#F0F3F1' }]}>
          <Text numberOfLines={1} style={styles.buttonText}>{card.button}</Text>
          <IconlyChevronRight size={16} color="#33413B" />
        </Pressable>
      </View>)}
    </ScrollView>
  </View>;
}
function Poster({ card, products, onPress }: { card: CuratedCard; products: Product[]; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`Explore ${card.title}`} onPress={onPress} style={styles.poster}>
    <LinearGradient colors={['rgba(255,255,255,0.04)', 'rgba(255,255,255,0.38)']} style={StyleSheet.absoluteFill} />
    <View style={styles.posterHalo} />
    <View style={[styles.sceneBadge, card.id === 'games' && { backgroundColor: '#F9D546' }]}><Text style={styles.sceneBadgeText}>{card.id === 'games' ? 'GAME NIGHT' : card.id === 'produce' ? 'FARM TO BASKET' : 'FRESH FROM THE COAST'}</Text></View>
    {products.some(p => p.imageUrl) ? products.filter(p => p.imageUrl).map((p, i) => <AppImage key={p.id} source={{ uri: p.imageUrl }} resizeMode="contain" style={[styles.posterImage, { left: `${i * 25 + 1}%`, bottom: i === 1 ? 30 : 5, transform: [{ rotate: `${(i - 1) * 10}deg` }] }]} />)
      : card.id === 'games' ? <View style={styles.playingCards}>{['#F0C83D', '#E53542', '#1B75B9'].map((color, i) => <View key={color} style={[styles.playingCard, { backgroundColor: color, transform: [{ rotate: `${(i - 1) * 17}deg` }], left: i * 45, top: i === 1 ? 0 : 20 }]}>
        <Text style={styles.cardCorner}>{i === 1 ? 'UNO' : i === 0 ? '+2' : '8'}</Text><View style={styles.cardOval}><Text style={styles.cardNumber}>{i === 1 ? 'UNO' : i === 0 ? '+2' : '8'}</Text></View>
      </View>)}</View> : <View style={styles.symbols}><Text style={styles.bigSymbol}>{card.symbol}</Text><Text style={styles.smallSymbol}>{card.id === 'produce' ? '🍎' : card.id === 'seafood' ? '🦐' : '🥨'}</Text></View>}
    <View style={styles.posterCaption}><Text style={[styles.posterCaptionText, { color: card.ink }]}>{card.id === 'games' ? 'Shuffle. Play. Repeat.' : card.id === 'produce' ? 'Fresh colours. Everyday goodness.' : 'Explore the collection'}</Text></View>
  </Pressable>;
}
const styles = StyleSheet.create({
  root: { paddingTop: 12, paddingBottom: 16, backgroundColor: '#FFFFFF' }, rail: { paddingHorizontal: 20, gap: 14, alignItems: 'stretch' },
  panel: { borderRadius: 24, padding: 7, overflow: 'hidden', gap: 10 },
  glow: { position: 'absolute', width: 170, height: 170, borderRadius: 85, right: -60, top: -90, backgroundColor: 'rgba(255,255,255,0.3)' },
  heading: { minHeight: 70, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 5 }, headerSymbol: { fontSize: 31 }, headingText: { flex: 1 },
  title: { fontFamily: APP_FONT.bold, fontSize: 21, lineHeight: 24 }, subtitle: { fontFamily: APP_FONT.medium, fontSize: 11, lineHeight: 15, marginTop: 4, opacity: 0.85 }, sparkle: { fontSize: 20, opacity: 0.55 },
  body: { minHeight: 260, flex: 1, gap: 8 }, skeleton: { height: 81, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.6)' },
  button: { height: 36, borderRadius: 18, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, margin: 0 },
  buttonText: { fontFamily: APP_FONT.semibold, fontSize: 13, lineHeight: 18, color: '#33413B' },
  poster: { flex: 1, minHeight: 260, borderRadius: 18, overflow: 'hidden', justifyContent: 'center', alignItems: 'center' }, posterHalo: { position: 'absolute', width: 210, height: 210, borderRadius: 105, backgroundColor: 'rgba(255,255,255,0.2)' },
  sceneBadge: { position: 'absolute', top: 10, left: 10, zIndex: 1, backgroundColor: '#FFFFFF', borderRadius: 12, paddingHorizontal: 9, paddingVertical: 5 }, sceneBadgeText: { fontFamily: APP_FONT.bold, fontSize: 9, letterSpacing: 0.6, color: '#234B36' },
  posterImage: { position: 'absolute', width: '50%', height: 220 }, symbols: { flexDirection: 'row', alignItems: 'center' }, bigSymbol: { fontSize: 110 }, smallSymbol: { fontSize: 75, marginLeft: -25, marginTop: 70 },
  posterCaption: { position: 'absolute', bottom: 8, left: 10, right: 10, alignItems: 'center' }, posterCaptionText: { fontFamily: APP_FONT.semibold, fontSize: 11 },
  playingCards: { width: 210, height: 200, marginBottom: 25 }, playingCard: { position: 'absolute', width: 110, height: 163, borderWidth: 5, borderColor: '#FFFFFF', borderRadius: 13, padding: 6, alignItems: 'center', justifyContent: 'center' },
  cardCorner: { position: 'absolute', top: 5, left: 6, fontFamily: APP_FONT.bold, fontSize: 13, color: '#FFFFFF' }, cardOval: { width: 80, height: 110, borderRadius: 50, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '22deg' }] }, cardNumber: { fontFamily: APP_FONT.bold, fontSize: 22, color: '#172C24', transform: [{ rotate: '-22deg' }] },
});
