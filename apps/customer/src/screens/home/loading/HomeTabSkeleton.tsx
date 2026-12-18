import { StyleSheet, View } from 'react-native';

/** Home-shaped placeholders below the live header. No minimum display time:
 * readiness replaces them when the visible data and photos are available. */
export function HomeTabSkeleton({ label = 'Loading products', testID, fill = false }: { label?: string; testID?: string; fill?: boolean }) {
  return <View testID={testID} style={[styles.root, fill && styles.fill]}>
    <View testID="skeleton-home" accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityState={{ busy: true }}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View testID="home-loading-collection" style={styles.collection}>
          <View style={styles.cards}>
            {[0, 1, 2].map(index => <View key={index} style={styles.collectionCard} />)}
          </View>
        </View>
        <View style={styles.section}>
          <View style={styles.banner} />
          <View style={styles.heading} />
          <View style={styles.cards}>
            {[0, 1, 2].map(index => <View key={index} style={styles.product}>
              <View style={styles.photo} /><View style={styles.line} /><View style={styles.shortLine} />
            </View>)}
          </View>
        </View>
      </View>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  root: { width: '100%', backgroundColor: '#FFFFFF', overflow: 'hidden' },
  fill: { flex: 1 },
  collection: { height: 264, padding: 16, paddingTop: 120, backgroundColor: '#E8E8EB', borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  cards: { flexDirection: 'row', gap: 12 },
  collectionCard: { flex: 1, minWidth: 0, height: 128, borderRadius: 18, backgroundColor: '#F5F5F7' },
  section: { padding: 16, gap: 16 },
  banner: { height: 112, borderRadius: 22, backgroundColor: '#ECECEF' },
  heading: { height: 14, width: '52%', borderRadius: 6, backgroundColor: '#ECECEF' },
  product: { flex: 1, minWidth: 0, gap: 10 },
  photo: { width: '100%', aspectRatio: 0.8, borderRadius: 16, backgroundColor: '#ECECEF' },
  line: { height: 10, width: '90%', borderRadius: 5, backgroundColor: '#ECECEF' },
  shortLine: { height: 10, width: '52%', borderRadius: 5, backgroundColor: '#ECECEF' },
});
