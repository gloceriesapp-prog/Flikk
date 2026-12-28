import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';
import { ArrowDown01Icon, ArrowUp01Icon } from '@hugeicons/core-free-icons';
import { LocalizedText as Text } from '../../features/language/LocalizedText';
import { translateCopy, translateUI, useLanguageRender } from '../../features/language/translate';
import type { Product } from '../../screens/home/products/types';
import { APP_FONT } from '../../theme/fonts';
import { AppIcon } from '../AppIcon';
import { NutritionTable } from './NutritionTable';

function Row({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={title} onPress={onToggle} style={styles.row}>
        <Text style={styles.rowTitle}>{title}</Text>
        <AppIcon icon={open ? ArrowUp01Icon : ArrowDown01Icon} size={18} color="#14171F" />
      </Pressable>
      {open && <View style={styles.content}>{children}</View>}
    </View>
  );
}

/** "View all product details": ingredients, nutrition and the selling store, only with what is really on file. */
export function ProductDetailsSection({ product }: { product: Pick<Product, 'ingredients' | 'nutrition' | 'sellerDetails'> }) {
  useLanguageRender();
  const { ingredients, nutrition, sellerDetails } = product;
  const hasProductDetails = !!(ingredients || nutrition);
  const [open, setOpen] = useState(false);
  const [productOpen, setProductOpen] = useState(true);
  const [storeOpen, setStoreOpen] = useState(!hasProductDetails);
  if (!hasProductDetails && !sellerDetails) return null;
  const heading = translateCopy('View all product details');
  const lines = sellerDetails ? [
    [translateCopy('Store name'), sellerDetails.name],
    [translateCopy('FSSAI licence'), sellerDetails.fssaiNumber],
    [translateUI('ui.56ef8f20955f2564', undefined, 'Address'), sellerDetails.address],
  ].filter((line): line is [string, string] => !!line[1]) : [];
  return (
    <View style={styles.card}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={heading} onPress={() => setOpen(value => !value)} style={styles.header}>
        <Text style={styles.title}>{heading}</Text>
        <View style={styles.arrow}><AppIcon icon={open ? ArrowUp01Icon : ArrowDown01Icon} size={14} color="#FFFFFF" /></View>
      </Pressable>
      {open && <View style={styles.body}>
        {hasProductDetails && <Row title={translateCopy('Product details')} open={productOpen} onToggle={() => setProductOpen(value => !value)}>
          {!!ingredients && <View style={styles.store}>
            {/* Typed by an admin from the pack, so it is not run through translation. */}
            <Text style={styles.storeLabel}>{translateCopy('Ingredients')}</Text>
            <RNText selectable style={styles.storeLine}>{ingredients}</RNText>
          </View>}
          {nutrition && <NutritionTable nutrition={nutrition} />}
        </Row>}
        {lines.length > 0 && <Row title={translateCopy('Store details')} open={storeOpen} onToggle={() => setStoreOpen(value => !value)}>
          <View style={styles.store}>
            {lines.map(([label, value]) => <Text key={label} selectable style={styles.storeLine}>
              <Text style={styles.storeLabel}>{label}: </Text>{value}
            </Text>)}
          </View>
        </Row>}
      </View>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, paddingHorizontal: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 12 },
  title: { flex: 1, fontFamily: APP_FONT.semibold, fontSize: 17, lineHeight: 23, color: '#14171F' },
  arrow: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#0B0D12', alignItems: 'center', justifyContent: 'center' },
  body: { gap: 8, paddingBottom: 16 },
  group: { backgroundColor: '#F9F9FA', borderRadius: 12, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44, paddingHorizontal: 12 },
  rowTitle: { flex: 1, fontFamily: APP_FONT.semibold, fontSize: 16, lineHeight: 22, color: '#14171F' },
  content: { paddingHorizontal: 4, paddingBottom: 4 },
  store: { gap: 6, paddingHorizontal: 8, paddingBottom: 10 },
  storeLine: { fontFamily: APP_FONT.medium, fontSize: 14, lineHeight: 20, color: '#14171F' },
  storeLabel: { fontFamily: APP_FONT.medium, fontSize: 14, lineHeight: 20, color: '#62646B' },
});
