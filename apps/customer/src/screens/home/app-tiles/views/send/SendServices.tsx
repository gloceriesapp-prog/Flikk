import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../../features/language/translate';
import { SEND_SERVICES } from './sendContent';
import { SEND, SEND_INSET } from './sendTheme';
import { SendEntryCards } from './SendEntryCards';
import { SendArtwork } from './SendArtwork';
import { useSendLocationAction } from './useSendLocationAction';

const MAX_OPTION_WIDTH = 78;

export function SendServices() {
  const { chooseItem, openLocation } = useSendLocationAction();
  const { width } = useWindowDimensions();
  const [rowWidth, setRowWidth] = useState(width);
  const columnWidth = Math.max(0, (rowWidth - 24) / 4);
  const optionWidth = Math.min(MAX_OPTION_WIDTH, columnWidth);
  const iconSize = Math.min(44, Math.max(24, optionWidth - 12));
  return <View style={styles.section}>
    <Text accessibilityRole="header" style={styles.title}>{translateCopy('What do you need?')}</Text>
    <SendEntryCards onSend={() => openLocation('pickup')} onReceive={() => openLocation('drop')} />
    <View testID="send-item-row" style={styles.row} onLayout={event => {
      const nextWidth = event.nativeEvent.layout.width;
      if (nextWidth > 0 && nextWidth !== rowWidth) setRowWidth(nextWidth);
    }}>
      {SEND_SERVICES.map(service => <View key={service.id} testID={`send-item-column-${service.id}`} style={{ width: columnWidth }}>
        <Pressable accessibilityRole="button" accessibilityLabel={translateCopy(service.label)}
        onPress={() => chooseItem(service.itemType)} style={styles.item}>
        <View style={[styles.art, { width: optionWidth, height: optionWidth }]}><SendArtwork file={service.file} fallback={service.id} size={iconSize} /></View>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={styles.label}>{translateCopy(service.label)}</Text>
      </Pressable>
      </View>)}
    </View>
  </View>;
}
const styles = StyleSheet.create({
  section: { paddingTop: 14, paddingBottom: 8, gap: 16 },
  title: { fontFamily: SEND.font.semibold, fontSize: 20, lineHeight: 25, color: '#191919', marginHorizontal: SEND_INSET },
  row: { width: '100%', flexDirection: 'row', flexWrap: 'nowrap', gap: 8 },
  item: { width: '100%', maxWidth: MAX_OPTION_WIDTH, alignSelf: 'center', alignItems: 'center', gap: 4 },
  art: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#F2F3F5', borderRadius: 16 },
  label: { width: '100%', fontFamily: SEND.font.semibold, fontSize: 13, lineHeight: 18, color: '#191919', textAlign: 'center' },
});
