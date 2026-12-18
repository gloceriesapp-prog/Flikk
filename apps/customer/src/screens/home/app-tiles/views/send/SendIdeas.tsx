import { ScrollView, StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../../features/language/translate';
import { SEND_IDEAS } from './sendContent';
import { SendSectionTitle } from './SendSectionTitle';
import { SEND, SEND_INSET } from './sendTheme';

// Two sideways rows of chips: everyday things people send across town.
export function SendIdeas() {
  const half = Math.ceil(SEND_IDEAS.length / 2);
  return <View>
    <SendSectionTitle hint="Little errands Udupi sends us every day">What people send</SendSectionTitle>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rows}>
      {[SEND_IDEAS.slice(0, half), SEND_IDEAS.slice(half)].map((row, index) => <View key={index} style={styles.row}>
        {row.map(idea => <View key={idea} style={styles.chip}><Text style={styles.chipText}>{translateCopy(idea)}</Text></View>)}
      </View>)}
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  rows: { paddingHorizontal: SEND_INSET, flexDirection: 'column', gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  chip: { backgroundColor: '#F6F3EA', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 },
  chipText: { fontFamily: SEND.font.semibold, fontSize: 14, color: SEND.ink },
});
