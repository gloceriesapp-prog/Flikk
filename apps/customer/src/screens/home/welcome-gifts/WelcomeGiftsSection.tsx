import { Platform, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { APP_FONT } from '../../../theme/fonts';
import { useWelcomeGiftProgress } from './useWelcomeGiftProgress';
import { useAppConfig } from '../../../api/appConfig';
import { readWelcomeGifts, type WelcomeGift } from '../../../../../../packages/home-content/welcomeGifts.js';
import type { GiftState } from './welcomeGiftProgress';

const GREEN = '#1E5935', INK = '#102014', YELLOW = '#FFD93D';
const condensed = Platform.select({ android: 'sans-serif-condensed', ios: 'HelveticaNeue-CondensedBlack', default: APP_FONT.extrabold });
const LABELS = ['1st Order', '2nd Order', '3rd Order'];

function Lock() {
  return <View style={styles.lock} accessible={false}><Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
    <Path d="M7 10V7a5 5 0 0 1 10 0v3h1a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h1Zm3 0h4V7a2 2 0 0 0-4 0v3Zm2 4a2 2 0 0 0-1 3.73V19h2v-1.27A2 2 0 0 0 12 14Z" fill="#FFFFFF" />
  </Svg></View>;
}

function GiftCard({ index, state, gift }: { index: number; state: GiftState; gift: WelcomeGift }) {
  // Missing discount/minimum amounts keep Fresh Catch locked, never ₹0 off.
  const available = gift.configured && state === 'available';
  const badge = available ? 'Available now' : state === 'completed' ? 'Order complete' : state === 'expired' ? 'Expired' : state === 'checking' ? 'Checking…' : LABELS[index];
  return <View testID={`welcome-gift-${index + 1}`} style={styles.cell} accessible accessibilityLabel={`${LABELS[index]}. ${badge}${available ? `. ${gift.title}. ${gift.detail}. ${gift.code ? `Code ${gift.code}` : ''}` : '. Gift details locked'}`}>
    <LinearGradient colors={available ? ['#F1F9DC', '#EDF7D9'] : ['#E6E9E2', '#C9CFC4']} style={[styles.card, available && styles.available]}>
      {available ? <>
        <Text style={styles.free} numberOfLines={1} adjustsFontSizeToFit>{gift.title}</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit style={styles.giftName}>{gift.detail.replace(/\s*\n\s*/g, ' ')}</Text>
        {gift.code ? <View style={styles.code}><Text numberOfLines={1} adjustsFontSizeToFit style={styles.codeText}>Code: {gift.code}</Text></View> : null}{gift.minimum ? <Text style={styles.minimum}>Min ₹{gift.minimum} · Fresh Catch only</Text> : null}
      </> : <><Text accessible={false} style={styles.hiddenGift}>GIFT</Text><Lock /></>}
    </LinearGradient>
    <View style={[styles.badge, available && styles.availableBadge]}><Text numberOfLines={1} adjustsFontSizeToFit style={styles.badgeText}>{badge}</Text></View>
  </View>;
}

export function WelcomeGiftsSection() {
  const { states, completed } = useWelcomeGiftProgress();
  const { copy } = useAppConfig();
  const config = readWelcomeGifts(copy);
  if (completed >= 3 || !config.enabled) return null;
  return <View testID="welcome-gifts" style={styles.root}>
    <View pointerEvents="none" style={styles.green} />
    <View pointerEvents="none" style={styles.leftRay} /><View pointerEvents="none" style={styles.rightRay} />
    <View style={styles.welcome}><Text style={styles.welcomeText}>WELCOME TO</Text><View style={styles.brand}><Text style={styles.brandText}>gloceries</Text></View></View>
    <View accessibilityRole="header" accessibilityLabel="3 gifts on your first 3 orders. Unlocks after delivery, each gift lasts 7 days" style={styles.heading}>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={styles.headline}><Text style={styles.yellow}>3 GIFTS</Text> ON YOUR FIRST 3 ORDERS</Text>
    </View>
    <View accessible={false} style={styles.progress}><View style={styles.track} />{states.map((state, index) => <View key={index} style={[styles.dot, (state === 'available' || state === 'completed') && styles.activeDot]} />)}</View>
    <View style={styles.gifts}>{states.map((state, index) => <GiftCard key={index} index={index} state={state} gift={config.gifts[index]!} />)}</View>
  </View>;
}

const styles = StyleSheet.create({
  root: { backgroundColor: '#FFFFFF', paddingTop: 16, paddingBottom: 8, marginBottom: 16 },
  green: { position: 'absolute', top: 0, bottom: 25, left: 0, right: 0, backgroundColor: GREEN },
  welcome: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFFFFF', borderRadius: 9, paddingVertical: 2, paddingHorizontal: 8 },
  welcomeText: { fontFamily: condensed, fontWeight: '900', fontSize: 15, color: INK },
  brand: { backgroundColor: '#ABDB38', borderWidth: 1.8, borderColor: INK, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 },
  brandText: { fontFamily: APP_FONT.extrabold, fontSize: 12, color: INK, letterSpacing: -0.4 },
  heading: { paddingHorizontal: 22, marginTop: 14, alignItems: 'center' },
  headline: { fontFamily: condensed, fontWeight: '900', fontSize: 27, lineHeight: 30, color: '#FFFFFF', textAlign: 'center' },
  yellow: { color: YELLOW },
  leftRay: { position: 'absolute', left: 24, top: 50, height: 18, width: 2.5, backgroundColor: YELLOW, transform: [{ rotate: '-36deg' }] },
  rightRay: { position: 'absolute', right: 24, top: 50, height: 18, width: 2.5, backgroundColor: YELLOW, transform: [{ rotate: '36deg' }] },
  progress: { marginTop: 9, marginHorizontal: 55, height: 10, flexDirection: 'row', justifyContent: 'space-between' },
  track: { position: 'absolute', left: 0, right: 0, height: 2, top: 4, backgroundColor: '#10361E' },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#10361E' },
  activeDot: { backgroundColor: YELLOW },
  gifts: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, marginTop: 12 },
  cell: { flex: 1, minWidth: 0 },
  card: { minHeight: 52, paddingHorizontal: 6, paddingVertical: 5, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 1 },
  available: { borderWidth: 1.5, borderColor: '#91C826', paddingTop: 9, paddingBottom: 5 },
  badge: { position: 'absolute', top: -9, alignSelf: 'center', maxWidth: '95%', backgroundColor: '#102014', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  availableBadge: { backgroundColor: '#408E2C' },
  badgeText: { fontFamily: APP_FONT.bold, fontSize: 10, lineHeight: 12, color: '#FFFFFF' },
  free: { fontFamily: condensed, fontWeight: '900', fontSize: 17, lineHeight: 19, color: '#254F16' },
  giftName: { fontFamily: APP_FONT.semibold, fontSize: 10.5, lineHeight: 12, textAlign: 'center', color: '#254F16' },
  code: { backgroundColor: '#408E2C', borderRadius: 8, alignSelf: 'stretch', paddingVertical: 1, marginTop: 1 },
  codeText: { fontFamily: APP_FONT.bold, fontSize: 11, lineHeight: 14, color: '#FFFFFF', textAlign: 'center' },
  minimum: { fontFamily: APP_FONT.medium, fontSize: 9, color: '#254F16', textAlign: 'center' },
  lock: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#102014', alignItems: 'center', justifyContent: 'center' },
  hiddenGift: { position: 'absolute', fontFamily: APP_FONT.extrabold, fontSize: 20, color: '#F1F3ED', textShadowColor: '#FFFFFF', textShadowRadius: 8, opacity: 0.5 },
});
