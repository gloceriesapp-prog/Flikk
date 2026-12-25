import { useEffect } from 'react';
import { Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useIsFocused } from '@react-navigation/native';
import Svg, { Path } from 'react-native-svg';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy, translateUI, useLanguageRender } from '../../../features/language/translate';
import { useAppConfig } from '../../../api/appConfig';
import { useHeaderPanelColour } from '../header-theme/useHeaderPanelColour';
import { APP_FONT } from '../../../theme/fonts';
import { markWelcomeCompletionSeen, type WelcomeOffer, type WelcomeStep } from '../../../api/welcomeOffer';
import { expiryLabel, rewardTitle } from '../../../features/welcome-offer/messages';
import { useWelcomeOffer } from '../../../features/welcome-offer/useWelcomeOffer';
import { WelcomeTexture } from './WelcomeTexture';

const INK = '#102014', YELLOW = '#FFE14D';
// Sizes in dp, measured on a 360 dp wide screen.
const SIDE = 16, GAP = 10, CARD_HEIGHT = 66, ROOT_BOTTOM = 14, GREEN_BELOW_CARD_TOP = 31, MAX_SCALE = 1.15;
const ORDINALS = ['st', 'nd', 'rd'];
const condensed = Platform.select({ android: 'sans-serif-condensed', ios: 'HelveticaNeue-CondensedBlack', default: APP_FONT.extrabold });
const LOCK_BODY = 'M6 10h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Zm6 4a2 2 0 0 0-1 3.73V19h2v-1.27A2 2 0 0 0 12 14Z';

function Unlock() {
  return <View style={styles.unlock}><Svg width={10} height={10} viewBox="0 0 24 24" fill="none">
    <Path d={LOCK_BODY} fill="#2FA84F" /><Path d="M8 10V7a4 4 0 0 1 7.6-1.7" stroke="#2FA84F" strokeWidth={2.6} strokeLinecap="round" />
  </Svg></View>;
}

function Lock() {
  return <View style={styles.lock} accessible={false}><Svg width={17} height={17} viewBox="0 0 24 24" fill="none">
    <Path d="M7 10V7a5 5 0 0 1 10 0v3h1a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h1Zm3 0h4V7a2 2 0 0 0-4 0v3Zm2 4a2 2 0 0 0-1 3.73V19h2v-1.27A2 2 0 0 0 12 14Z" fill="#FFFFFF" />
  </Svg></View>;
}

function Check() {
  return <View style={styles.check} accessible={false}><Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
    <Path d="m5 12.5 4.5 4.5L19 7.5" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
  </Svg></View>;
}

// Yellow line: filled up to the open step, or to the end once all are settled.
export function ladderProgress(steps: readonly Pick<WelcomeStep, 'state'>[]): number {
  if (steps.length < 2) return 1;
  const open = steps.findIndex(step => step.state === 'current' || step.state === 'locked');
  return open < 0 ? 1 : open / (steps.length - 1);
}

// "2nd Order" with a raised ordinal. Other languages show their own string as is.
function OrderLabel({ step }: { step: number }) {
  const suffix = ORDINALS[step - 1] ?? 'th';
  const english = `${step}${suffix} Order`;
  const text = translateUI('welcomeOffer.orderNumber', { order: `${step}${suffix}` }, '{order} Order');
  if (text !== english) return <Text numberOfLines={1} maxFontSizeMultiplier={MAX_SCALE} style={styles.badgeText}>{text}</Text>;
  return <View style={styles.ordinalRow}>
    <Text maxFontSizeMultiplier={MAX_SCALE} style={styles.badgeText}>{step}</Text>
    <Text maxFontSizeMultiplier={MAX_SCALE} style={[styles.badgeText, styles.ordinal]}>{suffix}</Text>
    <Text maxFontSizeMultiplier={MAX_SCALE} style={styles.badgeText}> Order</Text>
  </View>;
}

function StepCard({ step, now, width }: { step: WelcomeStep; now: number; width: number }) {
  const title = rewardTitle(step);
  const number = translateUI('welcomeOffer.step', { step: step.step }, 'Step {step}');
  const minimum = step.minCart > 0 ? translateUI('welcomeOffer.minimum', { amount: step.minCart }, 'Min ₹{amount}') : null;
  const note = step.state === 'done' ? translateUI('welcomeOffer.done', undefined, 'Used')
    : step.state === 'expired' ? translateUI('welcomeOffer.expired', undefined, 'Expired')
      : step.state === 'locked' ? translateUI('welcomeOffer.locked', { step: step.step - 1 }, 'Unlocks after step {step}')
        : step.reserved ? translateUI('welcomeOffer.reserved', undefined, 'On your current order') : expiryLabel(step.expiresAt, now);
  const current = step.state === 'current';
  const surprise = step.state === 'locked';
  const surpriseLabel = translateUI('welcomeOffer.surprise', undefined, 'Surprise gift');
  return <View testID={`welcome-step-${step.step}-${step.state}`} style={[styles.cell, { width }]} accessible
    accessibilityLabel={[number, surprise ? surpriseLabel : title, current ? minimum : null, note].filter(Boolean).join('. ')}>
    <View style={styles.lift}>
    <View style={[styles.card, current && styles.current, step.state === 'done' && styles.done]}>
      {!current && step.state !== 'done' && <LinearGradient colors={['#F4F5F2', '#D8DAD4', '#BCBFB7']} style={styles.gradient} />}
      {current ? <>
        <Text maxFontSizeMultiplier={MAX_SCALE} style={styles.reward} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{title}</Text>
        {minimum ? <View style={styles.pill}><Text maxFontSizeMultiplier={MAX_SCALE} numberOfLines={1} adjustsFontSizeToFit style={styles.pillText}>{minimum}</Text></View> : null}
        {step.reserved ? <Text maxFontSizeMultiplier={MAX_SCALE} numberOfLines={1} adjustsFontSizeToFit style={styles.note}>{note}</Text> : null}
      </> : step.state === 'done' ? <><Check /><Text maxFontSizeMultiplier={MAX_SCALE} numberOfLines={1} adjustsFontSizeToFit style={styles.settled}>{title}</Text></>
        : step.state === 'expired' ? <><Text maxFontSizeMultiplier={MAX_SCALE} numberOfLines={1} adjustsFontSizeToFit style={styles.settled}>{title}</Text><Text maxFontSizeMultiplier={MAX_SCALE} style={styles.settled}>{note}</Text></>
          // Locked: a surprise. The reward is blurred behind the lock.
          : <>
            <View style={styles.hidden} accessible={false}>
              <Text maxFontSizeMultiplier={MAX_SCALE} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={styles.ghost}>{title}</Text>
              <Lock />
            </View>
            <Text maxFontSizeMultiplier={MAX_SCALE} numberOfLines={1} adjustsFontSizeToFit style={styles.surprise}>{surpriseLabel}</Text>
          </>}
    </View>
    </View>
    <View style={[styles.badge, current && styles.openBadge]}>
      {current && <Unlock />}
      {current ? <Text numberOfLines={1} maxFontSizeMultiplier={MAX_SCALE} style={[styles.badgeText, styles.openText]}>{translateUI('welcomeOffer.availableNow', undefined, 'Available now')}</Text> : <OrderLabel step={step.step} />}
    </View>
  </View>;
}

function Welcome() {
  const custom = useAppConfig()?.copy?.['home.welcomeGifts.headline.top']?.trim();
  return <View style={styles.welcome}><Text style={styles.welcomeText}>{custom ? translateCopy(custom) : translateUI('welcomeOffer.welcomeTo', undefined, 'WELCOME TO')}</Text><View style={styles.brand}><Text style={styles.brandText}>gloceries</Text></View></View>;
}

// Shown once: seeing it on Home tells the server, which then hides the card
// for good. A failed call simply shows it again next time.
function Completion({ steps }: { steps: WelcomeOffer['steps'] }) {
  const focused = useIsFocused();
  const header = useHeaderPanelColour();
  useEffect(() => { if (focused) markWelcomeCompletionSeen().catch(() => {}); }, [focused]);
  const used = steps.filter(step => step.state === 'done').length;
  const text = used === steps.length ? translateUI('welcomeOffer.complete.all', { total: steps.length }, 'All {total} gifts used. Thank you!')
    : translateUI('welcomeOffer.complete.some', { used, total: steps.length }, '{used} of {total} gifts used. Thank you!');
  return <View testID="welcome-offer-complete" style={[styles.root, styles.complete, { backgroundColor: header }]}>
    <Welcome />
    <Text accessibilityRole="header" style={[styles.headline, styles.completeText]}>{text}</Text>
  </View>;
}

export function WelcomeGiftsSection() {
  useLanguageRender();
  const { data: offer, dataUpdatedAt } = useWelcomeOffer();
  const { width: screen } = useWindowDimensions();
  const header = useHeaderPanelColour();
  const copy = useAppConfig()?.copy;
  if (offer?.showCompletion) return <Completion steps={offer.steps} />;
  if (offer?.status !== 'active' || !offer.steps.length) return null;
  const { steps } = offer, total = steps.length;
  const own = (key: string) => { const text = copy?.[key]?.trim(); return text ? translateCopy(text.replace(/\{total\}/g, String(total))) : null; };
  const gifts = own('home.welcomeGifts.headline.highlight') ?? (total === 1 ? translateUI('welcomeOffer.gift', undefined, '1 GIFT') : translateUI('welcomeOffer.gifts', { total }, '{total} GIFTS'));
  const rest = own('home.welcomeGifts.headline.rest') ?? (total === 1 ? translateUI('welcomeOffer.onOrder', undefined, 'ON YOUR FIRST ORDER') : translateUI('welcomeOffer.onOrders', { total }, 'ON YOUR FIRST {total} ORDERS'));
  // Up to four cards fill the screen; five or six scroll sideways.
  const visible = Math.min(Math.max(total, 1), 4);
  const cell = Math.min(120, Math.floor((screen - SIDE * 2 - GAP * (visible - 1)) / visible));
  const span = (total - 1) * (cell + GAP);
  const reached = ladderProgress(steps);
  // The line runs halfway from the open step towards the next one.
  const filled = steps.some(step => step.state === 'current') ? Math.min(1, reached + 0.5 / Math.max(total - 1, 1)) : reached;
  const greenBottom = ROOT_BOTTOM + CARD_HEIGHT - GREEN_BELOW_CARD_TOP;
  return <View testID="welcome-gifts" style={styles.root}>
    <View pointerEvents="none" style={[styles.green, { bottom: greenBottom, backgroundColor: header }]} />
    <WelcomeTexture bottom={greenBottom} />
    <Welcome />
    <View accessible accessibilityRole="header" accessibilityLabel={`${gifts} ${rest}`} style={styles.heading}>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={MAX_SCALE} style={styles.headline}><Text style={styles.yellow}>{gifts}</Text> {rest}</Text>
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scroll}>
      <View>
        {total > 1 && <View accessible={false} style={styles.progress}>
          <View style={[styles.track, { left: cell / 2, width: span }]} />
          <View style={[styles.fill, { left: cell / 2, width: span * filled }]} />
          {steps.map(step => <View key={step.step} style={[styles.dotCell, { width: cell }]}>
            <View style={[styles.dot, (step.state === 'current' || step.state === 'done') && styles.activeDot]} />
          </View>)}
        </View>}
        <View style={styles.gifts}>
          {steps.map(step => <StepCard key={step.step} step={step} now={dataUpdatedAt} width={cell} />)}
        </View>
      </View>
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  root: { backgroundColor: '#FFFFFF', paddingTop: 16, marginBottom: 10 },
  green: { position: 'absolute', top: 0, left: 0, right: 0 },
  welcome: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 5, height: 24, paddingLeft: 8, paddingRight: 6, borderRadius: 5, backgroundColor: '#FFFFFF', borderLeftWidth: 2, borderBottomWidth: 2, borderColor: '#CFD6C9' },
  welcomeText: { fontFamily: condensed, fontWeight: '900', fontSize: 15, lineHeight: 19, color: INK },
  brand: { height: 16, justifyContent: 'center', backgroundColor: '#ABDB38', borderWidth: 1.5, borderColor: INK, borderRadius: 3, paddingHorizontal: 6 },
  brandText: { fontFamily: APP_FONT.extrabold, fontSize: 11, lineHeight: 13, color: INK, letterSpacing: -0.3 },
  heading: { paddingHorizontal: 24, marginTop: 13, alignItems: 'center' },
  headline: { fontFamily: condensed, fontWeight: '900', fontSize: 28, lineHeight: 32, color: '#FFFFFF', textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.18)', textShadowOffset: { width: 0, height: 1.5 }, textShadowRadius: 2 },
  yellow: { color: YELLOW },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: SIDE, paddingTop: 9, paddingBottom: ROOT_BOTTOM },
  progress: { flexDirection: 'row', gap: GAP, height: 8, marginBottom: 22 },
  track: { position: 'absolute', height: 1.2, top: 3.4, backgroundColor: '#0E2A14' },
  fill: { position: 'absolute', height: 1.6, top: 3.2, backgroundColor: YELLOW },
  dotCell: { alignItems: 'center', justifyContent: 'center' },
  dot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: '#33453A' },
  activeDot: { backgroundColor: YELLOW },
  gifts: { flexDirection: 'row', gap: GAP },
  cell: {},
  card: { height: CARD_HEIGHT, borderRadius: 8, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, paddingTop: 4, backgroundColor: '#D8DAD4' },
  gradient: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 },
  current: { backgroundColor: '#D6FBDB' },
  done: { backgroundColor: '#E8F3E9' },
  badge: { position: 'absolute', top: -8, alignSelf: 'center', maxWidth: '98%', height: 17, flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#141414', paddingHorizontal: 7, borderRadius: 9 },
  openBadge: { backgroundColor: '#1C6B2B', maxWidth: '100%', gap: 2, paddingLeft: 1, paddingRight: 4 },
  badgeText: { fontFamily: APP_FONT.semibold, fontSize: 10.5, lineHeight: 13, color: '#FFFFFF' },
  openText: { flexShrink: 1, fontSize: 10 },
  ordinalRow: { flexDirection: 'row', alignItems: 'flex-start' },
  ordinal: { fontSize: 7.5, lineHeight: 9 },
  unlock: { width: 14, height: 14, borderRadius: 7, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  reward: { fontFamily: APP_FONT.extrabold, fontSize: 20, lineHeight: 24, color: '#0F6B22', textTransform: 'uppercase', textAlign: 'center' },
  pill: { alignSelf: 'stretch', marginHorizontal: 2, height: 19, borderRadius: 5, backgroundColor: '#288237', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  pillText: { fontFamily: APP_FONT.bold, fontSize: 11, lineHeight: 14, color: '#FFFFFF' },
  note: { fontFamily: APP_FONT.medium, fontSize: 7.5, lineHeight: 10, color: '#254F16', textAlign: 'center' },
  settled: { fontFamily: APP_FONT.semibold, fontSize: 11.5, lineHeight: 14, color: '#4A4F4A', textAlign: 'center' },
  hidden: { alignSelf: 'stretch', height: 32, alignItems: 'center', justifyContent: 'center' },
  // Nearly clear letters with a wide shadow read as a blur on both platforms.
  ghost: { position: 'absolute', left: 0, right: 0, paddingVertical: 4, fontFamily: APP_FONT.extrabold, fontSize: 21, lineHeight: 26, color: 'rgba(255,255,255,0.08)', textShadowColor: 'rgba(70,82,66,0.9)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 12, textTransform: 'uppercase', textAlign: 'center' },
  surprise: { fontFamily: APP_FONT.bold, fontSize: 11.5, lineHeight: 14, color: '#3D4639' },
  lock: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#111111', alignItems: 'center', justifyContent: 'center', elevation: 3 },
  check: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#2FA84F', alignItems: 'center', justifyContent: 'center' },
  complete: { paddingBottom: 20 },
  // Soft lift, on a wrapper because the card itself clips its contents.
  lift: { borderRadius: 8, boxShadow: '0px 6px 12px rgba(16,32,20,0.18), 0px 1px 3px rgba(16,32,20,0.10)' },
  completeText: { marginTop: 12, paddingHorizontal: 22 },
});
