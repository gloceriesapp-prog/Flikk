import { StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { SEND } from './sendTheme';

// A drawn parcel for the hero: a yellow box with tape, a "glo" label and a
// few things peeking out. Plain views, no image asset.
export function SendParcelArt() {
  return <View style={styles.wrap} accessible={false}>
    <View style={[styles.peek, styles.peekLeft]} />
    <View style={[styles.peek, styles.peekMid]} />
    <View style={[styles.peek, styles.peekRight]} />
    <View style={styles.lid} />
    <View style={styles.box}>
      <View style={styles.tape} />
      <View style={styles.label}><Text style={styles.labelText}>glo</Text></View>
      <View style={[styles.dot, { left: 10, bottom: 12 }]} />
      <View style={[styles.dot, { right: 12, bottom: 22, width: 22, height: 22 }]} />
    </View>
  </View>;
}

const styles = StyleSheet.create({
  wrap: { width: 132, height: 128, alignItems: 'center', justifyContent: 'flex-end' },
  box: { width: 112, height: 82, borderRadius: 14, backgroundColor: SEND.yellow, borderWidth: 2.5, borderColor: SEND.ink, overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
    shadowColor: '#7A5A00', shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
  lid: { position: 'absolute', bottom: 74, width: 124, height: 16, borderRadius: 6, backgroundColor: SEND.yellowDeep, borderWidth: 2.5, borderColor: SEND.ink, zIndex: 2 },
  tape: { position: 'absolute', top: 0, bottom: 0, width: 16, backgroundColor: '#FFF3A8', opacity: 0.9 },
  label: { backgroundColor: SEND.ink, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 2, transform: [{ rotate: '-6deg' }] },
  labelText: { fontFamily: SEND.font.extrabold, fontSize: 18, color: SEND.yellow, letterSpacing: -0.5 },
  dot: { position: 'absolute', width: 16, height: 16, borderRadius: 8, backgroundColor: SEND.ink, opacity: 0.85 },
  peek: { position: 'absolute', borderRadius: 6, borderWidth: 2, borderColor: SEND.ink, bottom: 80 },
  peekLeft: { left: 16, width: 26, height: 40, backgroundColor: '#FFFFFF', transform: [{ rotate: '-14deg' }] },
  peekMid: { left: 50, width: 30, height: 34, backgroundColor: '#FF8A5B', transform: [{ rotate: '6deg' }] },
  peekRight: { right: 16, width: 24, height: 44, backgroundColor: '#7FD1AE', transform: [{ rotate: '16deg' }] },
});
