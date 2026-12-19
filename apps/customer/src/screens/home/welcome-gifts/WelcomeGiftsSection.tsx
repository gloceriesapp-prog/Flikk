import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { HOME_HEADER_BASE } from '../header-theme/homeHeaderPalette';
import { APP_FONT } from '../../../theme/fonts';
import { useWelcomeGiftProgress } from './useWelcomeGiftProgress';
import { useAppConfig } from '../../../api/appConfig';
import { readWelcomeGifts, type WelcomeGift } from '../../../../../../packages/home-content/welcomeGifts.js';
import { giftCardKind, giftProgressFill, type GiftCardKind } from './welcomeGiftProgress';

const INK = '#102014', YELLOW = '#FFD93D';
const condensed = Platform.select({ android: 'sans-serif-condensed', ios: 'HelveticaNeue-CondensedBlack', default: APP_FONT.extrabold });
const LABELS = ['1st Order', '2nd Order', '3rd Order'];
const ORDINALS = ['st', 'nd', 'rd'];
const LOCK_BODY = 'M6 10h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Zm6 4a2 2 0 0 0-1 3.73V19h2v-1.27A2 2 0 0 0 12 14Z';

function Unlock() {
  return <View style={styles.unlock}><Svg width={9} height={9} viewBox="0 0 24 24" fill="none">
    <Path d={LOCK_BODY} fill="#2FA84F" /><Path d="M8 10V7a4 4 0 0 1 7.6-1.7" stroke="#2FA84F" strokeWidth={2.6} strokeLinecap="round" />
  </Svg></View>;
}

// Badge copy with a raised ordinal ("2nd Order"), Noon-style.
function BadgeLabel({ index, text }: { index: number; text: string }) {
  if (text !== LABELS[index]) return <Text numberOfLines={1} style={styles.badgeText}>{text}</Text>;
  return <View style={styles.badgeRow}><Text style={styles.badgeText}>{index + 1}</Text><Text style={[styles.badgeText, styles.ordinal]}>{ORDINALS[index]}</Text><Text style={styles.badgeText}> Order</Text></View>;
}

function Lock() {
  return <View style={styles.lock} accessible={false}><Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
    <Path d="M7 10V7a5 5 0 0 1 10 0v3h1a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h1Zm3 0h4V7a2 2 0 0 0-4 0v3Zm2 4a2 2 0 0 0-1 3.73V19h2v-1.27A2 2 0 0 0 12 14Z" fill="#FFFFFF" />
  </Svg></View>;
}

const BADGES: Record<GiftCardKind, string | null> = { open: 'Available now', delivered: 'Delivered', expired: 'Expired', locked: null };

function Check() {
  return <View style={styles.check} accessible={false}><Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
    <Path d="m5 12.5 4.5 4.5L19 7.5" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
  </Svg></View>;
}

function GiftCard({ index, kind, gift }: { index: number; kind: GiftCardKind; gift: WelcomeGift }) {
  const badge = BADGES[kind] ?? LABELS[index]!;
  const details = kind === 'open' ? `. ${gift.title}. ${gift.detail}${gift.code ? `. Code ${gift.code}` : ''}` : kind === 'locked' ? '. Gift details locked' : '';
  return <View testID={`welcome-gift-${index + 1}`} style={styles.cell} accessible accessibilityLabel={`${LABELS[index]}. ${badge}${details}`}>
    <View style={[styles.card, styles[kind]]}>
      {kind === 'open' ? <>
        <Text style={styles.free} numberOfLines={1} adjustsFontSizeToFit>{gift.title}</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit style={styles.giftName}>{gift.detail.replace(/\s*\n\s*/g, ' ')}</Text>
        {gift.code ? <View style={styles.code}><Text numberOfLines={1} adjustsFontSizeToFit style={styles.codeText}>Code: <Text style={styles.codeValue}>{gift.code}</Text></Text></View> : null}
        {gift.minimum ? <Text style={styles.minimum}>Min ₹{gift.minimum} · Fresh Catch only</Text> : null}
      </> : kind === 'delivered' ? <Check /> : kind === 'expired' ? <Text style={styles.expiredText}>Missed</Text> : <>
        {/* Faint hint of the reward behind the lock. */}
        <Text accessible={false} numberOfLines={1} style={styles.hiddenGift}>{gift.title === 'LOCKED' ? 'GIFT' : gift.title}</Text>
        <Lock />
      </>}
    </View>
    <View style={[styles.badge, kind === 'open' && styles.openBadge]}>{kind === 'open' && <Unlock />}<BadgeLabel index={index} text={badge} /></View>
  </View>;
}

export function WelcomeGiftsSection() {
  const { states, completed } = useWelcomeGiftProgress();
  const { copy } = useAppConfig();
  const config = readWelcomeGifts(copy);
  if (completed >= 3 || !config.enabled) return null;
  const kinds = states.map((state, index) => giftCardKind(state, config.gifts[index]!.configured));
  const fill = giftProgressFill(states);
  return <View testID="welcome-gifts" style={styles.root}>
    <View pointerEvents="none" style={styles.green} />
    <View pointerEvents="none" style={styles.leftRay} /><View pointerEvents="none" style={styles.rightRay} />
    <View style={styles.welcome}><Text style={styles.welcomeText}>WELCOME TO</Text><View style={styles.brand}><Text style={styles.brandText}>gloceries</Text></View></View>
    <View accessibilityRole="header" accessibilityLabel="3 gifts on your first 3 orders. Unlocks after delivery, each gift lasts 7 days" style={styles.heading}>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={styles.headline}><Text style={styles.yellow}>3 GIFTS</Text> ON YOUR FIRST 3 ORDERS</Text>
    </View>
    <View accessible={false} style={styles.progress}><View style={styles.track} /><View style={[styles.fill, { width: `${fill * 100}%` }]} />{kinds.map((kind, index) => <View key={index} style={[styles.dot, (kind === 'open' || kind === 'delivered') && styles.activeDot]} />)}</View>
    <View style={styles.gifts}>{kinds.map((kind, index) => <GiftCard key={index} index={index} kind={kind} gift={config.gifts[index]!} />)}</View>
  </View>;
}

const styles = StyleSheet.create({
  root: { backgroundColor: '#FFFFFF', paddingTop: 16, paddingBottom: 8, marginBottom: 16 },
  green: { position: 'absolute', top: 0, bottom: 25, left: 0, right: 0, backgroundColor: HOME_HEADER_BASE },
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
  track: { position: 'absolute', left: 0, right: 0, height: 2, top: 4, backgroundColor: '#2A1512' },
  fill: { position: 'absolute', left: 0, height: 2, top: 4, backgroundColor: YELLOW },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#3A3A3A' },
  activeDot: { backgroundColor: YELLOW },
  gifts: { flexDirection: 'row', gap: 12, paddingHorizontal: 14, marginTop: 14 },
  cell: { flex: 1, minWidth: 0 },
  card: { flex: 1, minHeight: 56, backgroundColor: '#C9CAC7', paddingHorizontal: 6, paddingTop: 10, paddingBottom: 6, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 2, overflow: 'hidden' },
  open: { backgroundColor: '#D7F6DC', paddingHorizontal: 5, paddingBottom: 5 },
  delivered: { backgroundColor: '#E8F3E9' },
  expired: { backgroundColor: '#DADBD8' },
  locked: {},
  badge: { position: 'absolute', top: -9, alignSelf: 'center', maxWidth: '96%', flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#141414', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  openBadge: { backgroundColor: '#2FA84F', paddingLeft: 3 },
  check: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#2FA84F', alignItems: 'center', justifyContent: 'center' },
  expiredText: { fontFamily: APP_FONT.bold, fontSize: 13, color: '#6B6D69' },
  unlock: { width: 14, height: 14, borderRadius: 7, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  ordinal: { fontSize: 7, lineHeight: 9, alignSelf: 'flex-start' },
  badgeRow: { flexDirection: 'row', alignItems: 'center' },
  badgeText: { fontFamily: APP_FONT.semibold, fontSize: 10, lineHeight: 13, color: '#FFFFFF' },
  free: { fontFamily: condensed, fontWeight: '900', fontSize: 18, lineHeight: 20, color: '#1F6B30' },
  giftName: { fontFamily: APP_FONT.semibold, fontSize: 10.5, lineHeight: 12, textAlign: 'center', color: '#2E6B3A' },
  code: { backgroundColor: '#2FA84F', borderRadius: 8, alignSelf: 'stretch', paddingVertical: 3, marginTop: 2 },
  codeText: { fontFamily: APP_FONT.medium, fontSize: 11, lineHeight: 14, color: '#FFFFFF', textAlign: 'center' },
  codeValue: { fontFamily: APP_FONT.extrabold },
  minimum: { fontFamily: APP_FONT.medium, fontSize: 9, color: '#254F16', textAlign: 'center' },
  lock: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#111111', alignItems: 'center', justifyContent: 'center' },
  hiddenGift: { position: 'absolute', left: 0, right: 0, textAlign: 'center', fontFamily: condensed, fontWeight: '900', fontSize: 26, color: 'rgba(255,255,255,0.35)' },
});
