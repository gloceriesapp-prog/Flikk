import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { DeliveryTracking01Icon, Location01Icon, PackageIcon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../../../../components/AppIcon';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../../features/language/translate';
import { TileSectionTitle } from '../shared/TileSectionTitle';
import { SEND, SEND_INSET } from './sendTheme';

const STEPS = [
  { title: 'Add locations', body: 'Where it is, and where it’s going.', icon: Location01Icon, tilt: '-5deg' },
  { title: 'Choose your parcel', body: 'You’ll see the fare before you pay.', icon: PackageIcon, tilt: '4deg' },
  { title: 'Track your delivery', body: 'Follow the rider from pickup to drop.', icon: DeliveryTracking01Icon, tilt: '-3deg' },
] as const;

export function SendHowItWorks() {
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(180, Math.max(132, (width - SEND_INSET * 2) * 0.38));
  return <View>
    <TileSectionTitle>How it works</TileSectionTitle>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {STEPS.map((step, index) => <LinearGradient key={step.title} colors={['#A33BFF', '#B96BED', '#C88DF7']}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.card, { width: cardWidth }]}>
        <Svg accessible={false} pointerEvents="none" width="100%" height="100%" viewBox="0 0 180 270" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
          <Path d="M35 -20C58 46 156 51 199 124L199 188C103 149 30 169 -20 128L-20 -20Z" fill="#FFFFFF" opacity={0.08}/>
          <Path d="M-20 219C51 199 96 228 199 159L199 290H-20Z" fill="#FFFFFF" opacity={0.12}/>
        </Svg>
        <View style={styles.tag}><Text style={styles.tagText}>{translateCopy(`STEP ${index + 1}`)}</Text></View>
        <Text style={styles.title}>{translateCopy(step.title)}</Text>
        <Text style={styles.body}>{translateCopy(step.body)}</Text>
        <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.art}>
          <View style={[styles.phone, { transform: [{ rotate: step.tilt }] }]}>
            <View style={styles.speaker}/>
            <View style={styles.icon}><AppIcon icon={step.icon} size={34} color="#9B34E9" strokeWidth={1.7}/></View>
            {index === 0 ? <View style={styles.previewRows}>
              <View style={styles.locationRow}><View style={styles.dot}/><View style={styles.longLine}/></View>
              <View style={styles.connection}/>
              <View style={styles.locationRow}><View style={[styles.dot, { backgroundColor: '#F81947' }]}/><View style={styles.shortLine}/></View>
            </View> : index === 1 ? <View style={styles.previewRows}>
              <View style={styles.longLine}/><View style={styles.shortLine}/>
              <View style={styles.farePill}><Text style={styles.fareText}>{translateCopy('Review fare')}</Text></View>
            </View> : <View style={styles.map}>
              <Svg width="100%" height={45} viewBox="0 0 100 45" accessible={false}>
                <Path d="M7 34H38Q48 34 48 24V18Q48 9 58 9H91" fill="none" stroke="#A34BE6" strokeWidth={3} strokeDasharray="4 3" strokeLinecap="round"/>
                <Path d="M7 31V37M88 6H94V12H88Z" stroke="#F81947" strokeWidth={3}/>
              </Svg>
            </View>}
          </View>
        </View>
      </LinearGradient>)}
    </ScrollView>
  </View>;
}
const styles = StyleSheet.create({
  row: { paddingHorizontal: SEND_INSET, gap: 12, paddingBottom: 5 },
  card: { minHeight: 264, borderRadius: 25, padding: 13, overflow: 'hidden' },
  tag: { alignSelf: 'flex-start', backgroundColor: '#FDEE00', paddingHorizontal: 5, paddingVertical: 2, transform: [{ rotate: '-3deg' }] },
  tagText: { fontFamily: SEND.font.extrabold, fontSize: 10, color: '#7E1DC0' },
  title: { fontFamily: SEND.font.bold, fontSize: 17, lineHeight: 21, color: '#FFFFFF', marginTop: 10 },
  body: { fontFamily: SEND.font.medium, fontSize: 12, lineHeight: 17, color: '#FFFFFF', marginTop: 7 },
  art: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingTop: 17, paddingBottom: 4 },
  phone: { width: '92%', maxWidth: 122, minHeight: 122, backgroundColor: '#FFFFFF', borderColor: '#462247', borderWidth: 3, borderRadius: 16, padding: 9, gap: 8 },
  speaker: { width: 24, height: 3, backgroundColor: '#452343', borderRadius: 3, alignSelf: 'center' },
  icon: { alignItems: 'center', paddingVertical: 3 },
  previewRows: { gap: 6 },
  locationRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  dot: { width: 7, height: 7, backgroundColor: '#9B34E9', borderRadius: 4 },
  connection: { height: 7, borderLeftWidth: 1, borderColor: '#C9AADF', marginLeft: 3 },
  longLine: { width: '75%', height: 5, borderRadius: 3, backgroundColor: '#E5DCEB' },
  shortLine: { width: '55%', height: 5, borderRadius: 3, backgroundColor: '#E5DCEB' },
  farePill: { paddingVertical: 4, backgroundColor: '#FFF0F4', borderRadius: 6, alignItems: 'center' },
  fareText: { fontFamily: SEND.font.semibold, fontSize: 9, color: '#C8194C' },
  map: { backgroundColor: '#F3EAF8', borderRadius: 8, padding: 3 },
});
