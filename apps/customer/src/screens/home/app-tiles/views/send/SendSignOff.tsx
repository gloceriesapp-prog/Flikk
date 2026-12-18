import { StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../../features/language/translate';
import { SEND, SEND_INSET } from './sendTheme';

// The quiet sign-off at the end of Send.
export function SendSignOff() {
  return <View style={styles.wrap}>
    <Text style={styles.big}>{translateCopy('Anything,')}</Text>
    <Text style={styles.big}>{translateCopy('anywhere in Udupi.')}</Text>
    <Text style={styles.small}>{translateCopy('Made with 💛 by Glo Send')}</Text>
  </View>;
}

const styles = StyleSheet.create({
  wrap: { marginHorizontal: SEND_INSET, marginTop: 40, paddingBottom: 120 },
  big: { fontFamily: SEND.font.extrabold, fontSize: 34, lineHeight: 38, letterSpacing: -1, color: '#E4DCC2' },
  small: { fontFamily: SEND.font.semibold, fontSize: 14, color: SEND.muted, marginTop: 10 },
});
