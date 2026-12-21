import { useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';

export const RECENT_SEARCHES_KEY = 'gloceries:recent-searches:v1';
export const MAX_RECENT_SEARCHES = 6;
export const POPULAR_LOCAL_SEARCHES = [
  'Milk',
  'Mallige',
  'Bangude',
  'Onions',
  'Tender Coconut',
  'Eggs',
] as const;

export function mergeRecentSearches(existing: readonly string[], rawTerm: string): string[] {
  const term = rawTerm.trim();
  if (term.length < 2) return [...existing].slice(0, MAX_RECENT_SEARCHES);
  const normalized = term.toLowerCase();
  const deduped = existing.filter((item) => item.trim().toLowerCase() !== normalized);
  return [term, ...deduped].slice(0, MAX_RECENT_SEARCHES);
}

export async function loadRecentSearches(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length >= 2)
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

export async function persistRecentSearches(terms: readonly string[]): Promise<void> {
  try {
    await AsyncStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(terms.slice(0, MAX_RECENT_SEARCHES)));
  } catch {
    // Non-critical convenience storage; never block searching.
  }
}

export async function saveRecentSearch(existing: readonly string[], rawTerm: string): Promise<string[]> {
  const next = mergeRecentSearches(existing, rawTerm);
  await persistRecentSearches(next);
  return next;
}

export async function clearStoredRecentSearches(): Promise<void> {
  try {
    await AsyncStorage.removeItem(RECENT_SEARCHES_KEY);
  } catch {
    // Ignore storage failures when clearing local history.
  }
}

interface Props {
  recentSearches: readonly string[];
  onPickTerm: (term: string) => void;
  onClearRecent: () => void;
}

export function SearchChips({ recentSearches, onPickTerm, onClearRecent }: Props) {
  useLanguageRender();
  const handlePick = useCallback((term: string) => {
    onPickTerm(term);
  }, [onPickTerm]);

  return (
    <View testID="search-chips" style={styles.container}>
      {recentSearches.length > 0 ? (
        <View style={styles.section}>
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
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.row}>
            {recentSearches.map((term) => (
              <Pressable
                key={`recent:${term.toLowerCase()}`}
                testID={`recent-chip-${term}`}
                accessibilityRole="button"
                onPress={() => handlePick(term)}
                style={({ pressed }) => [styles.chip, pressed && styles.chipPressed]}
              >
                <Text numberOfLines={1} style={styles.chipText}>{term}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      <View style={styles.section}>
        <View style={styles.headerRow}>
          <Text style={styles.heading}>{translateUI('search.popular.title', undefined, 'Popular nearby')}</Text>
        </View>
        <View style={styles.wrapRow}>
          {POPULAR_LOCAL_SEARCHES.map((term) => (
            <Pressable
              key={`popular:${term}`}
              testID={`popular-chip-${term}`}
              accessibilityRole="button"
              onPress={() => handlePick(term)}
              style={({ pressed }) => [styles.chip, pressed && styles.chipPressed]}
            >
              <Text numberOfLines={1} style={styles.chipText}>{term}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 16, paddingTop: 14, paddingBottom: 6 },
  section: { gap: 10 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  heading: { fontFamily: APP_FONT.semibold, fontSize: 13.5, lineHeight: 18, color: '#374151' },
  clearText: { fontFamily: APP_FONT.medium, fontSize: 12.5, lineHeight: 16, color: '#6B7280' },
  row: { flexDirection: 'row', gap: 8, paddingHorizontal: 16 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16 },
  chip: {
    minHeight: 36,
    justifyContent: 'center',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  chipPressed: { backgroundColor: '#EEF2F6' },
  chipText: { fontFamily: APP_FONT.medium, fontSize: 13, lineHeight: 17, color: '#111827' },
});
