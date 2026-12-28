import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { ANDROID_SECTION_HEADING } from '../../../theme/typography';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { MANAGED_FONT } from '../../../theme/fonts';
import { useSectionHeading } from '../section-heading/SectionHeadingScope';
import type { HomeContentSection } from './contracts';

export function PremiumPlainSection({ section, count, onSeeAll, children }: { section: HomeContentSection; count: number; onSeeAll?: () => void; children: ReactNode }) {
  const { settings } = useSectionHeading();
  return <View style={{ backgroundColor: '#FFFFFF', paddingTop: 24, paddingBottom: 16 }}>
    <View style={{ paddingHorizontal: 16, marginBottom: 16, flexDirection: 'row', gap: 8, alignItems: 'center' }}>
      <View style={{ flex: 1 }}>
        <Text accessibilityRole="header" style={[{ fontFamily: MANAGED_FONT.bold, fontSize: 20, lineHeight: 24, color: '#101C10' }, ANDROID_SECTION_HEADING]}>{settings?.title || section.title}</Text>
        {section.subtitle ? <Text style={{ fontFamily: MANAGED_FONT.medium, fontSize: 13.5, lineHeight: 18, color: '#5c675a', marginTop: 4 }}>{settings?.subtitle || section.subtitle}</Text> : null}
      </View>
      {onSeeAll ? <Pressable accessibilityRole="button" onPress={onSeeAll} style={{ minHeight: 44, justifyContent: 'center' }}>
        <Text style={{ fontFamily: MANAGED_FONT.bold, fontSize: 14, color: '#155DFC' }}>View all {count}</Text>
      </Pressable> : null}
    </View>
    {children}
  </View>;
}
