import { createContext, useContext, useCallback, useLayoutEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { useContentText } from '../../../features/language/content/ContentText';
import { useLocale } from '../../../features/language/store';
import { searchProductDisplay } from '../../../components/ProductDetailSheet/flavourSelection';
import { ProductCardSurfaceContext } from './ProductCardLayout';
import { MANAGED_FONT, APP_FONT } from '../../../theme/fonts';
import type { Product } from './types';

export const PRODUCT_TITLE_FONT = {
  fontFamily: APP_FONT.semibold, fontSize: 14, letterSpacing: -0.15, includeFontPadding: false,
};
export const ProductTitleLayoutContext = createContext<{
  lines: 1 | 2;
  reportCardWidth: (width: number) => void;
} | null>(null);

// Measure names only, including virtualised cards that have not scrolled into
// view. Never mount extra product cards, galleries or cart subscriptions.
function TitleProbe({ product, report }: { product: Product; report: (id: string, lines?: number) => void }) {
  const name = useContentText('product', product.id, 'name', product.name);
  const premium = useContext(ProductCardSurfaceContext) === 'premium';
  useLayoutEffect(() => { report(product.id); }, [name, product.id, report]);
  return <Text testID={`product-title-probe-${product.id}`} style={[styles.probe, premium && { fontFamily: MANAGED_FONT.semibold, fontSize: 13.5 }]}
    onTextLayout={(event) => report(product.id, event.nativeEvent.lines.length)}>{name}</Text>;
}

// Cap off-screen text probes so large grids (e.g. 40-60 items) never trigger
// dozens of hidden native text layouts and setState commits; they simply
// reserve a consistent 2-line title slot instead.
export const TITLE_PROBE_LIMIT = 12;

function MeasuredTitles({ products, cardWidth, children }: PropsWithChildren<{ products: Product[]; cardWidth?: number }>) {
  const [width, setWidth] = useState(cardWidth ?? 0);
  const { fontScale } = useWindowDimensions();
  const locale = useLocale();
  const surface = useContext(ProductCardSurfaceContext);
  const reportCardWidth = useCallback((next: number) => {
    if (Number.isFinite(next) && next > 4) setWidth(previous => Math.abs(previous - next) < 0.5 ? previous : next);
  }, []);
  const shouldProbe = products.length > 0 && products.length <= TITLE_PROBE_LIMIT;
  const fixedLayout = useMemo(() => ({ lines: 2 as const, reportCardWidth }), [reportCardWidth]);
  const actualWidth = cardWidth ?? width;
  const names = useMemo(() => (shouldProbe ? products.map(searchProductDisplay) : []), [shouldProbe, products]);
  // Changing products, card width, language or accessibility text size starts a
  // fresh measurement. Reserve two lines until every name has been measured.
  const measurementKey = useMemo(
    () => (shouldProbe ? `${actualWidth}|${fontScale}|${locale}|${surface ?? ''}|${names.map(p => `${p.id}:${p.name}`).join('|')}` : ''),
    [shouldProbe, actualWidth, fontScale, locale, surface, names],
  );
  if (!shouldProbe) {
    return (
      <ProductTitleLayoutContext.Provider value={fixedLayout}>
        {children}
      </ProductTitleLayoutContext.Provider>
    );
  }
  return <TitleMeasurements generation={measurementKey} products={names} width={actualWidth} reportCardWidth={reportCardWidth}>
    {children}
  </TitleMeasurements>;
}

function TitleMeasurements({ generation, products, width, reportCardWidth, children }: PropsWithChildren<{
  generation: string; products: Product[]; width: number; reportCardWidth: (width: number) => void;
}>) {
  const [measurements, setMeasurements] = useState<{ generation: string; values: Record<string, number> }>({ generation, values: {} });
  const report = useCallback((id: string, lines?: number) => {
    setMeasurements(previous => {
      const values = previous.generation === generation ? previous.values : {};
      if (previous.generation === generation && values[id] === lines) return previous;
      const next = { ...values };
      if (lines === undefined) delete next[id];
      else next[id] = Math.max(1, lines);
      return { generation, values: next };
    });
  }, [generation]);
  const lines: 1 | 2 = measurements.generation === generation && products.length > 0 && products.every(product => measurements.values[product.id] === 1) ? 1 : 2;
  const layout = useMemo(() => ({ lines, reportCardWidth }), [lines, reportCardWidth]);
  return <ProductTitleLayoutContext.Provider value={layout}>
    {width > 4 && <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[styles.probes, { width: width - 4 }]}>
      {products.map(product => <TitleProbe key={`${generation}:${product.id}`} product={product} report={report} />)}
    </View>}
    {children}
  </ProductTitleLayoutContext.Provider>;
}

// One boundary per section, never shared between unrelated shelves.
export function ProductTitleLayout(props: PropsWithChildren<{ products: Product[]; cardWidth?: number }>) {
  return <MeasuredTitles {...props} />;
}
const styles = StyleSheet.create({
  probes: { position: 'absolute', left: 0, top: 0, opacity: 0 },
  probe: { ...PRODUCT_TITLE_FONT, position: 'absolute', width: '100%', lineHeight: 18 },
});
