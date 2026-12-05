import { LocalizedText as Text } from "../../../features/language/LocalizedText";
// One title style for every Home "All" section heading — so titles don't
// drift (they had ranged 17px–20px, semibold/bold, text-ink vs text-black/80,
// mb-3 vs mb-4). Bumped to text-xl (20px) for mobile readability per an
// explicit ask. Carries its own px-4 gutter + mb-4 gap, so a section wrapper
// should NOT also add px-4 (double-pads) — only ProductSection/DealsSection/
// CategorySectionGroup keep a wrapper px-4 for their grid math and pass their
// title's inset differently (see those files).

import { translateCopy, useLanguageRender } from '../../../features/language/translate';
import { Platform, View } from 'react-native';

// iOS renders the same point size visibly smaller than Android, so iOS gets +2px.
const TITLE_SIZE = Platform.OS === 'ios' ? 'text-[20px]' : 'text-[18px]';
export const SECTION_TITLE_TEXT_CLASS = `${TITLE_SIZE} font-bold tracking-tight text-ink/90`;

// Optional `subtitle` — admin-driven per-section sub-copy (useHomeSections).
// When set, the title gets a muted line under it and the group keeps the same
// mb-4 gap; when unset it renders exactly as before (single title line).
export function SectionTitle({ children, subtitle }: { children: React.ReactNode; subtitle?: string | null }) {
  useLanguageRender();
  const title = typeof children === 'string' ? translateCopy(children) : children;
  const sub = subtitle ? translateCopy(subtitle) : subtitle;
  if (!subtitle) {
    return <Text accessibilityRole="header" className={`mb-4 px-4 ${SECTION_TITLE_TEXT_CLASS}`}>{title}</Text>;
  }
  return (
    <View className="mb-4 px-4">
      <Text accessibilityRole="header" className={SECTION_TITLE_TEXT_CLASS}>{title}</Text>
      <Text className="mt-0.5 text-[13px] font-medium text-ink/50">{sub}</Text>
    </View>
  );
}
