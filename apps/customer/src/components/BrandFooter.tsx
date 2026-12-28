import { LocalizedText as Text } from "../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../features/language/translate";
// Brand sign-off — one shared component now, not the three near-identical
// copies that had drifted across this app (Categories' own CategoriesFooter,
// Home/AllTabSections importing that same file, and ProfileScreen's own
// hand-copied smaller variant with the version number added). Same slot/
// convention as Instamart's own "instamart / Crafted with 💙 in Bengaluru,
// India" block (reference), reworked for Gloceries: a wordmark plus a tagline,
// and a small hyperlocal callout underneath rather than a fabricated
// "trending" claim — Gloceries serves one zone (Kaup, outer Udupi, CLAUDE.md),
// so leaning into that is more honest and more distinctive than inventing
// a trend that isn't real.
//
// Two variants, not two components — `large` (the full-bleed low-opacity
// wordmark) for the end of a long scrolling grid/feed (Categories, Home's
// "All" tab, Store), `compact` (smaller, includes the real app version
// from package.json) for a Settings-style screen that already ends on its
// own list of rows (Profile). Same underlying content either way — no
// screen hand-rolls its own copy of this anymore.

import { HeartIcon } from '@hugeicons/core-free-icons';
import { Alert, Linking, Pressable, View } from 'react-native';
import { AppIcon } from './AppIcon';
import { useCopy } from '../api/appConfig';
import { colors } from '../theme/tokens';
import { SocialIcon } from './social/SocialIcon';
import { FssaiFooter } from './brand/FssaiFooter';
import packageJson from '../../package.json';

const APP_VERSION = packageJson.version;

interface Props {
  variant?: 'large' | 'compact';
  showSocialLinks?: boolean;
}

const SOCIAL_LINKS = [
  { name: 'instagram', get label() { return translateUI("ui.cb3975a670056e13", undefined, "Open Anyday on Instagram"); }, copyKey: 'app.social.instagramUrl' },
  { name: 'linkedin', get label() { return translateUI("ui.00a19acbb67327e9", undefined, "Open Anyday on LinkedIn"); }, copyKey: 'app.social.linkedinUrl' },
  { name: 'whatsapp', get label() { return translateUI("ui.51d3467505cacfbc", undefined, "Contact Anyday on WhatsApp"); }, copyKey: 'app.social.whatsappUrl' },
] as const;

const BRAND_COLORS = { instagram: '#C13584', linkedin: '#0A66C2', whatsapp: '#25D366' } as const;

/** `plain`: larger brand-coloured icons with no circle behind them. */
export function SocialLinksRow({ plain = false }: { plain?: boolean }) {
  useLanguageRender();
  // Admin App copy; anything but an https link (a "-" for example) hides it.
  const urls = {
    'app.social.instagramUrl': useCopy('app.social.instagramUrl'),
    'app.social.linkedinUrl': useCopy('app.social.linkedinUrl'),
    'app.social.whatsappUrl': useCopy('app.social.whatsappUrl'),
  };
  const links = SOCIAL_LINKS.map(link => ({ ...link, label: link.label, url: urls[link.copyKey].trim() })).filter(link => /^https:\/\/\S+$/.test(link.url));
  return (
    <View className={`mt-4 flex-row items-center ${plain ? 'gap-6' : 'gap-3'}`}>
      {links.map(link => <Pressable key={link.name} accessibilityRole="link" accessibilityLabel={link.label}
        className={`h-11 w-11 items-center justify-center rounded-full ${plain ? '' : 'bg-ink/5'}`}
        onPress={() => { void Linking.openURL(link.url).catch(() => Alert.alert('Could not open link', 'Please check your connection and try again.')); }}>
        <SocialIcon name={link.name} size={plain ? 34 : 24} color={plain ? BRAND_COLORS[link.name] : undefined} />
      </Pressable>)}
    </View>
  );
}

export function BrandFooter({ variant = 'large', showSocialLinks = false }: Props) {
  useLanguageRender();
  if (variant === 'compact') {
    return (
      <View className="items-center gap-1.5 pb-4 pt-5">
        <View className="flex-row items-center gap-2">
          <Text className="text-[13px] font-semibold text-ink/35">{translateUI("ui.324928c5bce19f03", undefined, "Anyday")}</Text>
          <Text className="text-[13px] font-semibold text-ink/35">v{APP_VERSION}</Text>
        </View>
        <View className="flex-row items-center gap-1">
          <Text className="text-xs font-medium text-ink/40">{translateUI("ui.42c6b818dcbcb4c3", undefined, "Made with")}</Text>
          <AppIcon icon={HeartIcon} size={11} color={colors.danger} fill={colors.danger} />
          <Text className="text-xs font-medium text-ink/40">{translateUI("ui.008db8f9f6702de7", undefined, "in Udupi, KA")}</Text>
        </View>
        <FssaiFooter />
      </View>
    );
  }

  return (
    // pb-44, not a screen's own pb-28 — this block sits at the very
    // bottom of the scroll, right where BottomNavBar's floating pill +
    // CartBar/FreeDeliveryBar stack overlaps content (BottomNavBar.tsx:
    // that overlay reaches roughly insets.bottom + 140px up from the
    // physical bottom edge). Whatever's above this footer never reaches
    // that far down, so only this block needs the extra clearance.
    <View className="mt-8 px-6 pb-44 pt-10">
      <Text className="text-5xl font-semibold tracking-tight text-ink/10">{translateUI("ui.324928c5bce19f03", undefined, "Anyday")}</Text>
      {/* Real filled heart (AppIcon's `fill` prop — see that component's own
          note on why `color` alone never solid-fills a hugeicons stroke
          icon), not the ❤️ emoji — renders identically across platforms
          instead of whatever heart glyph each OS's emoji font ships. */}
      <View className="mt-2 flex-row items-center gap-1">
        <Text className="text-sm font-medium text-ink/50">{translateUI("ui.42c6b818dcbcb4c3", undefined, "Made with")}</Text>
        <AppIcon icon={HeartIcon} size={14} color={colors.danger} fill={colors.danger} />
        <Text className="text-sm font-medium text-ink/50">{translateUI("ui.c18335b552801c68", undefined, "in Udupi (Tulunadu), India")}</Text>
      </View>
      {showSocialLinks && <SocialLinksRow />}
      <FssaiFooter />
    </View>
  );
}
