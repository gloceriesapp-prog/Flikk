import { ProductTitleLayout } from '../../home/products/ProductTitleLayout';
import { recommendationInStock } from './recommendationInStock';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { ProductCard } from '../../home/products/ProductCard';
import { useCartRecommendationProducts } from './useCartRecommendationProducts';
import { ForgotToAddModal } from './ForgotToAddModal';
import { IconlyChevronRight } from '../../../components/icons/iconly';
import { APP_FONT } from '../../../theme/fonts';
import { cartStyles } from '../cartStyles';

const PREVIEW_SIZE = 6;
interface Props { cartItemIds: string[] }
export function ForgotToAddSection({ cartItemIds }: Props) {
  const { data: catalog = [] } = useCartRecommendationProducts();
  const [page, setPage] = useState(0);
  const [showAll, setShowAll] = useState(false);
  // Keep a tapped card mounted so its quantity control can expand in place.
  const [excludedIds, setExcludedIds] = useState(() => new Set(cartItemIds));
  const candidates = [...new Map(catalog.filter(product => recommendationInStock(product) && !excludedIds.has(product.id)).map(product => [product.id, product])).values()];
  if (!candidates.length) return null;
  const start = (page * PREVIEW_SIZE) % candidates.length;
  const products = [...candidates.slice(start), ...candidates.slice(0, start)].slice(0, PREVIEW_SIZE);
  return <ProductTitleLayout products={products}><View style={styles.card}>
    <View style={styles.heading}>
      <Text accessibilityRole="header" style={styles.title}>{translateCopy('A few more good picks')}</Text>
      {candidates.length > PREVIEW_SIZE && <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Show other picks')}
        onPress={() => { setExcludedIds(new Set(cartItemIds)); setPage(value => value + 1); }} style={styles.refresh}>
        <Text style={styles.refreshText}>{translateCopy('Show other picks')}</Text>
      </Pressable>}
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rail} contentContainerStyle={styles.railContent}>
      {products.map(product => <ProductCard key={product.id} product={product} widthClassName="w-[104px]" cartPreview />)}
    </ScrollView>
    {candidates.length > PREVIEW_SIZE && <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Browse more')}
      onPress={() => setShowAll(true)} style={styles.seeAll}>
      <Text style={styles.seeAllText}>{translateCopy('Browse more')}</Text>
      <IconlyChevronRight size={17} color="#242936" />
    </Pressable>}
    {showAll && <ForgotToAddModal visible cartItemIds={cartItemIds} onClose={() => setShowAll(false)} />}
  </View></ProductTitleLayout>;
}
const styles = StyleSheet.create({
  card: { ...cartStyles.card, paddingTop: 4 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12 },
  title: { flex: 1, ...cartStyles.title },
  refresh: { minHeight: 44, justifyContent: 'center' },
  refreshText: cartStyles.link,
  seeAll: { minHeight: 44, marginTop: 16, borderRadius: 12, backgroundColor: '#F0F0F5', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  seeAllText: { fontFamily: APP_FONT.semibold, fontSize: 15, color: '#242936' },
  rail: { marginHorizontal: -16 },
  railContent: { paddingHorizontal: 16, gap: 12, alignItems: 'flex-start' },
});
