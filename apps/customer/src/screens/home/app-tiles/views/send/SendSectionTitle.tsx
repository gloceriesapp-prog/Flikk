import { StyleSheet } from 'react-native';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../../features/language/translate';
import { SEND, SEND_INSET } from './sendTheme';

export function SendSectionTitle({ children }: { children: string }) {
  return <Text accessibilityRole="header" style={styles.title}>{translateCopy(children)}</Text>;
}

const styles = StyleSheet.create({
  title: { fontFamily: SEND.font.extrabold, fontSize: 20, letterSpacing: -0.3, color: SEND.ink, marginHorizontal: SEND_INSET, marginTop: 26, marginBottom: 12 },
});
