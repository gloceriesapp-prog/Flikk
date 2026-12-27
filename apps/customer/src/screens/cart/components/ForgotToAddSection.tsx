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

const PREVIEW_SIZE = 10;
interface Props { cartItemIds: string[] }
export function ForgotToAddSection({ cartItemIds }: Props) {
  const { data: catalog = [] } = useCartRecommendationProducts();
  const [showAll, setShowAll] = useState(false);
  // Keep a tapped card mounted so its quantity control can expand in place.
  const [excludedIds] = useState(() => new Set(cartItemIds));
  const candidates = [...new Map(catalog.filter(product => recommendationInStock(product) && !excludedIds.has(product.id)).map(product => [product.id, product])).values()];
  if (!candidates.length) return null;
  const products = candidates.slice(0, PREVIEW_SIZE);
  return <ProductTitleLayout products={products}><View style={styles.card}>
    <View style={styles.heading}>
      <Text accessibilityRole="header" style={styles.title}>{translateCopy('Recommended for you')}</Text>
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rail} contentContainerStyle={styles.railContent}>
      {products.map(product => <ProductCard key={product.id} product={product} widthClassName="w-[86px]" cartPreview />)}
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
  seeAll: { minHeight: 44, marginTop: 16, borderRadius: 12, backgroundColor: '#F0F0F5', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  seeAllText: { fontFamily: APP_FONT.semibold, fontSize: 15, color: '#242936' },
  rail: { marginHorizontal: -16 },
  railContent: { paddingHorizontal: 16, gap: 12, alignItems: 'flex-start' },
});
