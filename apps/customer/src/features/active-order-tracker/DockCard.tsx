// The surface both order cards share: white, with a soft lift off the screen.
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

export function DockCard({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    width: '100%', maxWidth: 330, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 9, paddingVertical: 7,
    borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: 'rgba(16, 32, 20, 0.10)',
    elevation: 10, shadowColor: '#101C10', shadowOpacity: 0.18, shadowRadius: 14, shadowOffset: { width: 0, height: 6 },
  },
});
