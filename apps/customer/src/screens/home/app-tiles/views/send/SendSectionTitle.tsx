import { StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../../features/language/translate';
import { SEND, SEND_INSET } from './sendTheme';

// Section heading: a bold title with a short helper line under it.
export function SendSectionTitle({ children, hint }: { children: string; hint?: string }) {
  return <View style={styles.wrap}>
    <Text accessibilityRole="header" style={styles.title}>{translateCopy(children)}</Text>
    {hint ? <Text style={styles.hint}>{translateCopy(hint)}</Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  wrap: { marginHorizontal: SEND_INSET, marginTop: 28, marginBottom: 14, gap: 3 },
  title: { fontFamily: SEND.font.extrabold, fontSize: 21, lineHeight: 25, letterSpacing: -0.4, color: SEND.ink },
  hint: { fontFamily: SEND.font.medium, fontSize: 13, lineHeight: 18, color: SEND.muted },
});
