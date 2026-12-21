import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../../features/language/translate';
import { SendParcelArt } from './SendParcelArt';
import { TILE_TYPE } from '../shared/tileType';
import { useVerticalConfig } from '../../useVerticals';
import { SEND, SEND_INSET } from './sendTheme';

// One headline over Send's continuous orange backdrop, beside the parcel art.
export function SendHero() {
  const { hero, palette } = useVerticalConfig('send');
  return <View style={styles.hero}>
    <Svg accessible={false} pointerEvents="none" width="100%" height="100%" viewBox="0 0 400 300" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
      <Path d="M-40 45C90 180 245 225 440 55M50 65C95 215 250 270 420 135" fill="none" stroke={palette.selected[1]} strokeWidth={28} strokeLinecap="round" opacity={0.12} />
    </Svg>
    <View style={styles.row}>
      <View style={styles.copy}>
        <Text style={styles.title}>{translateCopy(hero.title ?? "Pick, drop or shop. We've got it.")}</Text>
      </View>
      <SendParcelArt />
    </View>
    <View style={styles.strip}>
      <View style={[styles.liveDot, { backgroundColor: palette.accent }]} />
      <Text style={[styles.stripText, { color: palette.accent }]}>{translateCopy(hero.badge ?? 'Coming soon to Udupi, Manipal & Kaup')}</Text>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  hero: { paddingTop: 18, paddingBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: SEND_INSET, gap: 6 },
  copy: { flex: 1, minWidth: 0, paddingBottom: 4 },
  title: { ...TILE_TYPE.hero, color: SEND.ink },
  strip: { alignSelf: 'center', marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: SEND.ink, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: SEND.yellow },
  stripText: { fontFamily: SEND.font.semibold, fontSize: 13, color: SEND.yellow },
});
