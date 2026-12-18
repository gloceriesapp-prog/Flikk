import { ScrollView, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../../../components/AppIcon';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../../features/language/translate';
import { SEND_SERVICES } from './sendContent';
import { TileSectionTitle } from '../shared/TileSectionTitle';
import { TILE_TYPE } from '../shared/tileType';
import { SEND, SEND_INSET } from './sendTheme';

// Round service bubbles; the first one wears the yellow.
export function SendServices() {
  return <View>
    <TileSectionTitle subtitle="Pick what you need moved">What can we do?</TileSectionTitle>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {SEND_SERVICES.map((service, index) => <View key={service.id} style={styles.item}>
        <View style={[styles.bubble, index === 0 && styles.bubbleHero]}>
          <AppIcon icon={service.icon} size={30} color={SEND.ink} strokeWidth={1.8} />
        </View>
        <Text numberOfLines={1} style={styles.label}>{translateCopy(service.label)}</Text>
      </View>)}
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: SEND_INSET, gap: 14 },
  item: { width: 78, alignItems: 'center', gap: 8 },
  bubble: { width: 74, height: 74, borderRadius: 37, backgroundColor: SEND.cream, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: SEND.line },
  bubbleHero: { backgroundColor: SEND.yellow, borderColor: SEND.ink, borderWidth: 2 },
  label: { ...TILE_TYPE.label, color: SEND.ink },
});
