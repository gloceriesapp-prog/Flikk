import { StyleSheet, View } from 'react-native';

export function DealZoneSkeleton({ topInset }: { topInset: number }) {
  return (
    <View testID="deal-zone-skeleton" style={styles.root}>
      <View style={[styles.hero, { height: topInset + 178 }]} />
      <View style={styles.section}>
        <View style={styles.title} />
        <View style={styles.rail}>
          <View style={styles.card} />
          <View style={styles.card} />
          <View style={styles.card} />
        </View>
      </View>
      <View style={styles.section}>
        <View style={[styles.title, { width: 140 }]} />
        <View style={styles.rail}>
          <View style={styles.card} />
          <View style={styles.card} />
          <View style={styles.card} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  hero: { width: '100%', backgroundColor: '#1E5B33', opacity: 0.16 },
  section: { paddingHorizontal: 16, paddingTop: 20, gap: 12 },
  title: { width: 180, height: 18, borderRadius: 6, backgroundColor: '#ECEEF1' },
  rail: { flexDirection: 'row', gap: 10 },
  card: { flex: 1, height: 170, borderRadius: 12, backgroundColor: '#ECEEF1' },
});
