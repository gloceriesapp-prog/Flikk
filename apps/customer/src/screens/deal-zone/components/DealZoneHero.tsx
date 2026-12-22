import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Search01Icon, Share08Icon } from '@hugeicons/core-free-icons';
import type { DealZoneHeroConfig } from '../../../../../../packages/home-content/dealZone.js';
import { AppIcon } from '../../../components/AppIcon';
import { APP_FONT } from '../../../theme/fonts';

interface Props {
  hero: DealZoneHeroConfig;
  topInset: number;
  onShare: () => void;
  onSearch: () => void;
}

export const DEAL_ZONE_HERO_CONTENT_HEIGHT = 178;

function darkerShade(hex: string): string {
  const cleaned = hex.replace('#', '');
  if (cleaned.length !== 6) return '#154325';
  const r = Math.max(0, Math.round(parseInt(cleaned.slice(0, 2), 16) * 0.72));
  const g = Math.max(0, Math.round(parseInt(cleaned.slice(2, 4), 16) * 0.72));
  const b = Math.max(0, Math.round(parseInt(cleaned.slice(4, 6), 16) * 0.72));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function DealZoneHero({ hero, topInset, onShare, onSearch }: Props) {
  const bg = hero.backgroundColor || '#1E5B33';
  const accent = hero.accentColor || '#FFE234';
  const deep = darkerShade(bg);

  return (
    <LinearGradient
      colors={[bg, deep]}
      start={{ x: 0.2, y: 0 }}
      end={{ x: 0.8, y: 1 }}
      style={[styles.hero, { paddingTop: topInset + 10, minHeight: topInset + DEAL_ZONE_HERO_CONTENT_HEIGHT }]}
    >
      {/* Subtle decorative discount marks matching Noon's clean Deal Zone art */}
      <Text pointerEvents="none" accessible={false} style={[styles.pct, styles.pctLeft]}>%</Text>
      <Text pointerEvents="none" accessible={false} style={[styles.pct, styles.pctRightTop]}>%</Text>
      <Text pointerEvents="none" accessible={false} style={[styles.pct, styles.pctRightBottom]}>%</Text>
      <View pointerEvents="none" accessible={false} style={[styles.orb, styles.orbLeft, { backgroundColor: accent }]} />
      <View pointerEvents="none" accessible={false} style={[styles.orb, styles.orbRight, { backgroundColor: accent }]} />

      <View style={styles.actionsRow}>
        <Pressable
          testID="deal-zone-hero-share"
          accessibilityRole="button"
          accessibilityLabel="Share Deal Zone"
          onPress={onShare}
          hitSlop={8}
          style={styles.iconCircle}
        >
          <AppIcon icon={Share08Icon} size={18} color="#101C10" strokeWidth={2} />
        </Pressable>
        <Pressable
          testID="deal-zone-hero-search"
          accessibilityRole="button"
          accessibilityLabel="Search products"
          onPress={onSearch}
          hitSlop={8}
          style={styles.iconCircle}
        >
          <AppIcon icon={Search01Icon} size={18} color="#101C10" strokeWidth={2} />
        </Pressable>
      </View>

      <View style={styles.wordmarkWrap}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{hero.title || 'DEAL'}</Text>
          <View style={[styles.hangingBadge, { backgroundColor: accent }]}>
            <Text style={[styles.hangingPct, { color: bg }]}>%</Text>
          </View>
        </View>
        <Text style={[styles.accentTitle, { color: accent }]}>{hero.accentTitle || 'zone'}</Text>
        {!!hero.subtitle && (
          <Text numberOfLines={1} style={styles.subtitle}>{hero.subtitle}</Text>
        )}
      </View>

      {/* Clean layered podium plinth along the bottom edge */}
      <View pointerEvents="none" accessible={false} style={styles.podiumWrap}>
        <View style={[styles.podiumTop, { backgroundColor: '#56B847' }]} />
        <View style={[styles.podiumBase, { backgroundColor: '#3D9834' }]} />
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  hero: {
    width: '100%',
    paddingHorizontal: 16,
    paddingBottom: 24,
    overflow: 'hidden',
    position: 'relative',
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    zIndex: 2,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmarkWrap: {
    alignItems: 'center',
    marginTop: 2,
    zIndex: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  title: {
    fontFamily: APP_FONT.extrabold,
    fontSize: 48,
    lineHeight: 50,
    letterSpacing: -1.5,
    color: '#FFFFFF',
    includeFontPadding: false,
  },
  hangingBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    marginLeft: 2,
    marginTop: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hangingPct: {
    fontFamily: APP_FONT.extrabold,
    fontSize: 15,
    includeFontPadding: false,
  },
  accentTitle: {
    fontFamily: APP_FONT.extrabold,
    fontSize: 40,
    lineHeight: 40,
    letterSpacing: -1,
    marginTop: -6,
    includeFontPadding: false,
  },
  subtitle: {
    marginTop: 4,
    fontFamily: APP_FONT.medium,
    fontSize: 12.5,
    lineHeight: 16,
    color: 'rgba(255,255,255,0.86)',
  },
  podiumWrap: {
    position: 'absolute',
    bottom: -4,
    alignSelf: 'center',
    alignItems: 'center',
  },
  podiumTop: {
    width: 156,
    height: 12,
    borderTopLeftRadius: 48,
    borderTopRightRadius: 48,
    opacity: 0.9,
  },
  podiumBase: {
    width: 210,
    height: 12,
    borderTopLeftRadius: 64,
    borderTopRightRadius: 64,
    marginTop: -2,
    opacity: 0.85,
  },
  pct: {
    position: 'absolute',
    fontFamily: APP_FONT.extrabold,
    color: 'rgba(134, 239, 172, 0.22)',
  },
  pctLeft: {
    fontSize: 58,
    left: -6,
    bottom: 42,
    transform: [{ rotate: '-14deg' }],
  },
  pctRightTop: {
    fontSize: 44,
    right: 6,
    top: 44,
    transform: [{ rotate: '12deg' }],
  },
  pctRightBottom: {
    fontSize: 50,
    right: 18,
    bottom: 18,
    transform: [{ rotate: '-8deg' }],
  },
  orb: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 9,
    opacity: 0.85,
  },
  orbLeft: {
    left: 22,
    bottom: 24,
  },
  orbRight: {
    right: 30,
    top: 108,
    width: 14,
    height: 14,
    borderRadius: 7,
  },
});
