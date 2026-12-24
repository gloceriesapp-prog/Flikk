import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../../features/language/translate';
import { SendArtwork } from './SendArtwork';
import { SEND, SEND_INSET } from './sendTheme';

export function SendEntryCards({ onSend, onReceive }: { onSend: () => void; onReceive: () => void }) {
  const { width } = useWindowDimensions();
  const iconSize = Math.min(44, Math.max(32, ((width - SEND_INSET * 2 - 10) / 2) * 0.24));
  return <View style={styles.row}>
    {[
      { title: 'Send a parcel', caption: 'Pick up from me', file: 'send-parcel', fallback: 'parcels' as const, action: onSend },
      { title: 'Receive a parcel', caption: 'Deliver to me', file: 'receive-parcel', fallback: 'returns' as const, action: onReceive },
    ].map(item => <Pressable key={item.file} accessibilityRole="button" accessibilityLabel={translateCopy(item.title)}
      onPress={item.action} style={styles.card}>
      <SendArtwork file={item.file} fallback={item.fallback} size={iconSize} />
      <View style={styles.copy}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={styles.title}>{translateCopy(item.title)}</Text>
        <Text style={styles.caption}>{translateCopy(item.caption)}</Text>
      </View>
    </Pressable>)}
  </View>;
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10, paddingHorizontal: SEND_INSET, marginTop: 4, marginBottom: 14 },
  card: { flex: 1, minWidth: 0, minHeight: 78, backgroundColor: '#F2F3F5', borderRadius: 16, paddingHorizontal: 10,
    paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 7 },
  copy: { flex: 1, minWidth: 0, gap: 3 },
  title: { fontFamily: SEND.font.semibold, fontSize: 13, lineHeight: 18, color: '#191919' },
  caption: { fontFamily: SEND.font.medium, fontSize: 11, lineHeight: 16, color: '#686B73' },
});
