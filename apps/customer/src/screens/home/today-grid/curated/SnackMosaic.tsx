import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { AppImage } from '../../../../components/AppImage';
import { ProductDetailSheet } from '../../../../components/ProductDetailSheet/ProductDetailSheet';
import { APP_FONT } from '../../../../theme/fonts';
import type { Product } from '../../products/types';

const MOODS = [{ icon: '🍿', label: 'Movie munchies' }, { icon: '🥨', label: 'Crunch time' }, { icon: '🍪', label: 'Sweet breaks' }, { icon: '🥜', label: 'Little bites' }];
export function SnackMosaic({ products, loading, onExplore }: { products: Product[]; loading: boolean; onExplore: () => void }) {
  const [selected, setSelected] = useState<Product | null>(null);
  return <View style={styles.root}>
    {(products.length ? products.slice(0, 4) : MOODS).map((item, i) => {
      const product = 'id' in item ? item : null;
      return <Pressable key={product?.id ?? i} accessibilityRole="button" accessibilityLabel={product ? `View ${product.name}` : MOODS[i]!.label}
        onPress={() => product ? setSelected(product) : onExplore()} style={[styles.tile, { backgroundColor: i % 3 === 0 ? '#FFF8E9' : '#FFFFFF' }, products.length > 0 && products.length <= 2 && { width: '100%' }, products.length === 1 && { minHeight: 260 }]}>
        {loading ? <View style={styles.skeleton} /> : product ? <>
          <AppImage source={{ uri: product.imageUrl }} resizeMode="contain" style={[styles.image, products.length === 1 && { height: 190 }]} />
          <Text numberOfLines={1} style={styles.name}>{product.name}</Text>
          <Text numberOfLines={1} style={styles.price}>₹{product.price.toLocaleString('en-IN')}</Text>
        </> : <><Text accessible={false} style={styles.icon}>{MOODS[i]!.icon}</Text><Text style={styles.mood}>{MOODS[i]!.label}</Text></>}
      </Pressable>;
    })}
    {selected && <ProductDetailSheet product={selected} visible onClose={() => setSelected(null)} />}
  </View>;
}
const styles = StyleSheet.create({
  root: { flex: 1, minHeight: 260, flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignContent: 'center' },
  tile: { width: '48%', minHeight: 125, borderRadius: 16, padding: 8, alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: 70 }, name: { fontFamily: APP_FONT.semibold, color: '#4F351D', fontSize: 11, marginTop: 4 }, price: { fontFamily: APP_FONT.bold, color: '#29251E', fontSize: 12, marginTop: 3 },
  icon: { fontSize: 43 }, mood: { fontFamily: APP_FONT.semibold, fontSize: 11, color: '#6A421E', marginTop: 8 }, skeleton: { height: 92, width: '100%', borderRadius: 10, backgroundColor: '#F1E8D7' },
});
