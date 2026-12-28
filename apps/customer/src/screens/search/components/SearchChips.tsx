import { useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Pressable, StyleSheet, View } from 'react-native';
import { Search01Icon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../../components/AppIcon';
import { AppImage } from '../../../components/AppImage';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';

export const RECENT_SEARCHES_KEY = 'gloceries:recent-searches:v1';
export const MAX_RECENT_SEARCHES = 6;
/** A searched term and, once results have loaded, the first matching product's picture. */
export type RecentSearch = { term: string; image?: string };

/** Newest first; searching a term again moves it to the front and keeps its picture. */
export function mergeRecentSearches(existing: readonly RecentSearch[], rawTerm: string, image?: string): RecentSearch[] {
  const term = rawTerm.trim();
  if (term.length < 2) return existing.slice(0, MAX_RECENT_SEARCHES);
  const same = (item: RecentSearch) => item.term.trim().toLowerCase() === term.toLowerCase();
  const picture = image ?? existing.find(same)?.image;
  return [picture ? { term, image: picture } : { term }, ...existing.filter((item) => !same(item))].slice(0, MAX_RECENT_SEARCHES);
}

/** Adds a picture to an entry without changing the order. */
export function withRecentImage(existing: readonly RecentSearch[], rawTerm: string, image: string): readonly RecentSearch[] {
  const term = rawTerm.trim().toLowerCase();
  const index = existing.findIndex((item) => item.term.toLowerCase() === term);
  if (index < 0 || existing[index]!.image === image) return existing;
  return existing.map((item, i) => (i === index ? { ...item, image } : item));
}

export async function loadRecentSearches(): Promise<RecentSearch[]> {
  try {
    const raw = await AsyncStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Older installs saved plain strings.
    return parsed
      .map((item: unknown) => (typeof item === 'string' ? { term: item } : item as RecentSearch))
      .filter((item) => typeof item?.term === 'string' && item.term.trim().length >= 2)
      .map(({ term, image }) => (typeof image === 'string' && image ? { term, image } : { term }))
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

export async function persistRecentSearches(entries: readonly RecentSearch[]): Promise<void> {
  try {
    await AsyncStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(entries.slice(0, MAX_RECENT_SEARCHES)));
  } catch {
    // Non-critical convenience storage; never block searching.
  }
}

export async function clearStoredRecentSearches(): Promise<void> {
  try {
    await AsyncStorage.removeItem(RECENT_SEARCHES_KEY);
  } catch {
    // Ignore storage failures when clearing local history.
  }
}

interface Props {
  recentSearches: readonly RecentSearch[];
  onPickTerm: (term: string) => void;
  onClearRecent: () => void;
}

export function SearchChips({ recentSearches, onPickTerm, onClearRecent }: Props) {
  useLanguageRender();
  const handlePick = useCallback((term: string) => {
    onPickTerm(term);
  }, [onPickTerm]);
  if (recentSearches.length === 0) return null;

  return (
    <View testID="search-chips" style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.heading}>{translateUI('search.recent.title', undefined, 'Recent searches')}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={translateUI('search.recent.clearLabel', undefined, 'Clear recent searches')}
          hitSlop={8}
          onPress={onClearRecent}
        >
          <Text style={styles.clearText}>{translateUI('search.recent.clear', undefined, 'Clear')}</Text>
        </Pressable>
      </View>
      {/* Two rows at most: anything that would start a third is cut off whole. */}
      <View testID="recent-rows" style={styles.rows}>
        {recentSearches.map(({ term, image }) => (
          <Pressable
            key={term.toLowerCase()}
            testID={`recent-chip-${term}`}
            accessibilityRole="button"
            accessibilityLabel={term}
            onPress={() => handlePick(term)}
            className="active:opacity-60"
            style={styles.slot}
          >
            {/* The box is a plain View: NativeWind drops a style function on Pressable. */}
            <View style={styles.chip}>
              <View style={styles.picture}>
                {image
                  ? <AppImage source={{ uri: image }} style={styles.image} resizeMode="contain" accessible={false} />
                  : <AppIcon icon={Search01Icon} size={16} color="#6B7280" />}
              </View>
              <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.chipText}>{term}</Text>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const CHIP_HEIGHT = 44, ROW_GAP = 8;

const styles = StyleSheet.create({
  container: { gap: 10, paddingTop: 14, paddingBottom: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  heading: { fontFamily: APP_FONT.semibold, fontSize: 13.5, lineHeight: 18, color: '#374151' },
  clearText: { fontFamily: APP_FONT.medium, fontSize: 12.5, lineHeight: 16, color: '#6B7280' },
  rows: {
    flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-start', columnGap: 8, rowGap: ROW_GAP,
    marginHorizontal: 16, maxHeight: CHIP_HEIGHT * 2 + ROW_GAP, overflow: 'hidden',
  },
  slot: { maxWidth: '100%' },
  chip: {
    height: CHIP_HEIGHT, flexDirection: 'row', alignItems: 'center', gap: 8,
    borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#FFFFFF',
    paddingLeft: 6, paddingRight: 12,
  },
  picture: { width: 32, height: 32, borderRadius: 8, overflow: 'hidden', backgroundColor: '#F6F7F9', alignItems: 'center', justifyContent: 'center' },
  image: { width: 32, height: 32 },
  chipText: { maxWidth: 108, flexShrink: 1, fontFamily: APP_FONT.medium, fontSize: 13, lineHeight: 17, color: '#111827' },
});
