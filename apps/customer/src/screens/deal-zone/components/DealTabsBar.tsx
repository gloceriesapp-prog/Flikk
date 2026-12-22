import { Pressable, StyleSheet, Text, View } from 'react-native';
import { APP_FONT } from '../../../theme/fonts';
import type { DealZoneSection } from '../useDealZone';

interface Props {
  tabs: DealZoneSection[];
  activeSlug: string;
  onSelect: (slug: string) => void;
}

const TAB_ACCENTS: Record<string, { bg: string; text: string }> = {
  'for-you': { bg: '#FFF1F2', text: '#E11D48' },
  'combo-deals': { bg: '#F3E8FF', text: '#6D28D9' },
  exclusive: { bg: '#EFF6FF', text: '#EA580C' },
};

export function DealTabsBar({ tabs, activeSlug, onSelect }: Props) {
  if (!tabs.length) return null;

  return (
    <View style={styles.bar}>
      {tabs.map((tab) => {
        const active = tab.slug === activeSlug;
        const accent = TAB_ACCENTS[tab.slug] ?? { bg: '#F3F4F6', text: '#1E5B33' };
        return (
          <Pressable
            key={tab.slug}
            testID={`deal-tab-${tab.slug}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(tab.slug)}
            style={[styles.tab, active && { backgroundColor: accent.bg }]}
          >
            <Text
              numberOfLines={2}
              style={[styles.label, { color: active ? accent.text : '#374151' }]}
            >
              {tab.title}
            </Text>
            {active && <View style={[styles.indicator, { backgroundColor: accent.text }]} />}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: '#E5E7EB',
  },
  tab: {
    flex: 1,
    minHeight: 54,
    paddingHorizontal: 8,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  label: {
    fontFamily: APP_FONT.extrabold,
    fontSize: 12.5,
    lineHeight: 15,
    letterSpacing: 0.2,
    textAlign: 'center',
  },
  indicator: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
  },
});
