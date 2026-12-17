import type { Product } from '../../products/types';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useIsFocused } from '@react-navigation/native';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { AppImage } from '../../../../components/AppImage';
import { IconlyChevronRight } from '../../../../components/icons/iconly';
import { APP_FONT } from '../../../../theme/fonts';
import { useLocationStore } from '../../../../store/useLocationStore';
import { useAuthStore } from '../../../../store/useAuthStore';
import { fetchCardPage, type GridCard } from '../api';
import { trackImpression } from '../analytics';
import { BentoProductRow } from './BentoProductRow';
import { bentoPalette } from './carouselLayout';

export interface BentoPanelContent { products: Product[]; isLoading: boolean; isError: boolean }
interface Props { content?: BentoPanelContent; card: GridCard; index: number; active: number; width: number; slot: string; heroId: string; onPress: () => void; onOverlayChange: (open: boolean) => void; duplicate?: boolean; load?: boolean }
export function BentoCarouselPanel({ card, index, active, width, slot, heroId, onPress, onOverlayChange, content, duplicate = false, load = Math.abs(active - index) <= 1 }: Props) {
  const focused = useIsFocused();
  const location = useLocationStore(state => state.location);
  const customerId = useAuthStore(state => state.customerId);
  const palette = bentoPalette(index);
  const query = useQuery({
    queryKey: ['home', 'today-grid', 'carousel-products', card.id, location?.latitude, location?.longitude, customerId, slot, card.target],
    queryFn: ({ signal }) => fetchCardPage(card.id, signal), enabled: !content && focused && load,
    staleTime: 60_000, gcTime: 30 * 60_000, retry: 1,
  });
  const products = (content?.products ?? query.data?.products ?? []).filter(product => product.isAvailable !== false).slice(0, 5);
  const poster = !content && index === 0 && !!card.imageUrl && ['todays-catch','village-fresh','veg-for-tomorrow','fresh-by-7','fruits-vegetables'].includes(card.id);
  const mosaic = !poster && index % 3 === 2 && products.length >= 3;
  const loading = content ? content.isLoading : query.isPending && !query.isError;
  useEffect(() => {
    if (!content && index === active && !duplicate) trackImpression({ cardId: card.id, slot, position: index, hero: heroId });
  }, [active, index, card.id, slot, heroId, duplicate, content]);
  return <View testID={`bento-panel-${card.id}`} accessibilityElementsHidden={duplicate || index !== active}
    importantForAccessibility={!duplicate && index === active ? 'auto' : 'no-hide-descendants'} style={[styles.panel, { width, height: Math.round(width * 1.48), backgroundColor: palette.background }]}>
    {poster ? <>
      <AppImage source={{uri:card.imageUrl!}} resizeMode="cover" style={StyleSheet.absoluteFill} accessible={false}/>
      <View pointerEvents="none" style={[styles.posterHeading,{backgroundColor:palette.background}]}><Text numberOfLines={2} style={[styles.posterTitle,{color:palette.ink}]}>{card.title}</Text></View>
      <View style={{flex:1}}/>
    </> : <>
    {/* Title top-left in the card's ink, the card's artwork top-right. */}
    <Pressable disabled={content?.isLoading} onPress={onPress} accessibilityRole="button" accessibilityLabel={card.title} style={styles.header}>
      <View style={styles.heading}>
        <Text numberOfLines={2} style={[styles.title, { color: palette.ink }]}>{card.title}</Text>
        {card.tag ? <Text numberOfLines={1} style={[styles.tag, { color: palette.ink }]}>{card.tag}</Text> : null}
      </View>
      {card.imageUrl && <AppImage source={{ uri: card.imageUrl }} resizeMode="contain" style={styles.headerArt} />}
    </Pressable>
    <View style={styles.products}>
      {mosaic ? <View style={styles.mosaic}>{products.map(product=><Pressable key={product.id} onPress={onPress} accessibilityRole="button" accessibilityLabel={`Explore ${product.name}`} style={[styles.mosaicTile,{width:products.length>4?'31%':'47%'}]}>
        <Text numberOfLines={2} style={styles.mosaicTitle}>{product.name}</Text><AppImage source={{uri:product.imageUrl}} resizeMode="contain" style={styles.mosaicImage}/>
      </Pressable>)}</View> : products.length > 0 ? products.slice(0,4).map(product => <BentoProductRow key={product.id} product={product} appearance="list" onOverlayChange={onOverlayChange} />)
        : loading ? [0, 1, 2].map(i => <View key={i} testID="bento-row-skeleton" style={styles.skeleton} />)
        : <Pressable onPress={onPress} style={styles.fallback} accessibilityRole="button" accessibilityLabel={`Explore ${card.title}`}>
          {card.imageUrl && <AppImage source={{ uri: card.imageUrl }} resizeMode="contain" style={styles.fallbackImage} />}
          <Text style={[styles.fallbackTitle, { color: palette.ink }]}>Explore {card.title}</Text>
        </Pressable>}
    </View>
    </>}
    {/* A darker strip of the card colour across the bottom edge. */}
    <Pressable testID={`bento-more-${card.id}`} disabled={content?.isLoading} onPress={onPress} accessibilityRole="button" accessibilityLabel={`See all ${card.title} products`} accessibilityState={{ disabled: !!content?.isLoading }} className="active:opacity-80" style={[styles.more, { backgroundColor: palette.band }, content?.isLoading && styles.moreDisabled]}>
      <Text numberOfLines={1} style={styles.moreText}>{poster ? 'Shop now' : 'See all'}</Text><IconlyChevronRight size={16} color="#1A1D1B" />
    </Pressable>
  </View>;
}
const styles = StyleSheet.create({
  posterHeading:{margin:4,padding:12,borderRadius:16},posterTitle:{fontFamily:APP_FONT.bold,fontSize:24,lineHeight:28,textAlign:'center'},
  mosaic:{flex:1,flexDirection:'row',flexWrap:'wrap',gap:7},mosaicTile:{width:'47%',height:'46%',borderRadius:14,backgroundColor:'#FFFFFF',padding:6,overflow:'hidden'},mosaicTitle:{fontFamily:APP_FONT.semibold,fontSize:11,lineHeight:14,color:'#252B28',height:28},mosaicImage:{flex:1,width:'100%'},
  panel: { borderRadius: 22, paddingTop: 14, paddingHorizontal: 12, gap: 6, overflow: 'hidden' },
  header: { minHeight: 64, flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  headerArt: { width: 84, height: 60, marginTop: -4 },
  heading: { flex: 1, gap: 2 },
  title: { fontFamily: APP_FONT.extrabold, fontSize: 21, lineHeight: 23, letterSpacing: -0.3 },
  tag: { fontFamily: APP_FONT.semibold, fontSize: 11, opacity: 0.8 },
  products: { flex: 1, gap: 4 },
  skeleton: { height: 74, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.6)' },
  fallback: { flex: 1, minHeight: 242, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.55)', alignItems: 'center', justifyContent: 'center', padding: 16, gap: 14 },
  fallbackImage: { width: '100%', height: 160 },
  fallbackTitle: { fontFamily: APP_FONT.semibold, fontSize: 16, textAlign: 'center' },
  more: { minHeight: 44, marginHorizontal: -12, marginTop: 4, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center' },
  morePressed: { backgroundColor: '#F0F3F2' },
  moreDisabled: { opacity: 0.55 },
  moreText: { flexShrink: 1, fontFamily: APP_FONT.bold, fontSize: 15, lineHeight: 20, color: '#1A1D1B' },
});
