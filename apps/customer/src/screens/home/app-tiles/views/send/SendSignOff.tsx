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
  wrap: { backgroundColor: '#F2F3F5', marginTop: 24, paddingHorizontal: SEND_INSET, paddingTop: 30, paddingBottom: 120 },
  big: { fontFamily: SEND.font.extrabold, fontSize: 34, lineHeight: 38, letterSpacing: -1, color: '#B3B6BE' },
  small: { fontFamily: SEND.font.semibold, fontSize: 14, color: '#757982', marginTop: 10 },
});
