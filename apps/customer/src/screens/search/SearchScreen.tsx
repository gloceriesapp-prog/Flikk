import { LocalizedText as Text } from "../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../features/language/translate";
import { ScreenSkeleton } from '../../components/loading/ScreenSkeleton';
// Item-only search: live products and their admin-added flavours, with
// product suggestions while typing and a paged results grid on submission.
import { useEffect, useMemo, useState } from 'react';
import { useProductListLoading } from '../../components/media/useProductListLoading';
import { ImageRequestPriorityBoundary } from '../../components/media/ImageRequestPriority';
import { ActivityIndicator, Keyboard, Pressable, ScrollView, View } from 'react-native';
import { ScreenStatusBar as StatusBar } from '../../components/ScreenStatusBar';
import { FlashList } from '@shopify/flash-list';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ProductCard } from '../home/products/ProductCard';
import type { Product } from '../home/products/types';
import { useCategoryWindows, useDeliveryEstimateMinutes } from '../../api/deliverySettings';
import { productAvailability } from '../../utils/productAvailability';
import { searchProductDisplay } from '../../components/ProductDetailSheet/flavourSelection';
import { useProductSearch } from './useProductSearch';
import { SearchChips, clearStoredRecentSearches, loadRecentSearches, mergeRecentSearches, persistRecentSearches, withRecentImage, type RecentSearch } from './components/SearchChips';
import { SearchHeader } from './components/SearchHeader';
import { SearchSuggestions } from './components/SearchSuggestions';
import { SearchTypeahead } from './components/SearchTypeahead';
import { buildSuggestions, type TypeaheadSuggestion } from './searchTypeahead';
import type { AppStackParamList } from '../../navigation/types';
import { useCollectionBottomPadding } from '../../navigation/home/useCollectionBottomPadding';

type Props = NativeStackScreenProps<AppStackParamList, 'Search'>;

const MIN_QUERY_LENGTH = 2;
// About five suggestion rows; the rest scroll inside the panel.
const TYPEAHEAD_MAX_HEIGHT = 280;

export function SearchScreen({ navigation, route }: Props) {
  useLanguageRender();
  const listBottomPadding = useCollectionBottomPadding(40);
  const storeId = route.params?.storeId;
  const [query, setQueryValue] = useState('');
  const [recentSearches, setRecentSearches] = useState<RecentSearch[]>([]);
  // Typing shows text suggestions (SearchTypeahead); the keyboard search key
  // or a picked suggestion submits and shows the full results. Editing the
  // text again goes back to suggestions.
  const [submitted, setSubmitted] = useState(false);
  const setQuery = (text: string) => { setQueryValue(text); setSubmitted(false); };
  const trimmedQuery = query.trim();
  const isSearching = trimmedQuery.length >= MIN_QUERY_LENGTH;
  useEffect(() => {
    if (storeId) return;
    let active = true;
    void loadRecentSearches().then((terms) => { if (active) setRecentSearches(terms); });
    return () => { active = false; };
  }, [storeId]);
  const rememberTerm = (term: string) => {
    if (storeId) return;
    setRecentSearches((prev) => mergeRecentSearches(prev, term));
  };
  const submit = () => {
    if (isSearching) {
      rememberTerm(trimmedQuery);
      setSubmitted(true);
      Keyboard.dismiss();
    }
  };

  const search = useProductSearch(query, storeId);
  const { data: matchingProducts = [], isLoading: isLoadingProducts } = search;

  const suggestions = useMemo(
    () => (isSearching && !submitted
      ? buildSuggestions(trimmedQuery, matchingProducts.map((p) => searchProductDisplay(p).name))
      : []),
    [isSearching, submitted, trimmedQuery, matchingProducts],
  );
  const pickSuggestion = (s: TypeaheadSuggestion) => {
    Keyboard.dismiss();
    rememberTerm(s.label);
    setQueryValue(s.label);
    setSubmitted(true);
  };
  const pickChip = (term: string) => {
    Keyboard.dismiss();
    rememberTerm(term);
    setQueryValue(term);
    setSubmitted(true);
  };
  const clearRecent = () => {
    setRecentSearches([]);
    void clearStoredRecentSearches();
  };

  // Delivery estimate + browse clock lifted ONCE for the whole grid (issue #22,
  // same as ProductSection used to do) instead of each card self-subscribing —
  // the 30s tick re-renders this screen node, renderItem recomputes each
  // product's (cheap, pure) availability, and the memoized card only re-renders
  // for a product whose availability actually changed.
  const estimatedMinutes = useDeliveryEstimateMinutes();
  const categoryWindows = useCategoryWindows();

  // Final results view: searching, settled (not loading/debouncing/errored).
  // Only then do we surface the product grid; while a query is still
  // resolving we show the spinner alone, as before.
  const showResults = isSearching && submitted && !search.isError && !isLoadingProducts && !search.isDebouncing;
  const loading = useProductListLoading(showResults ? matchingProducts : [], 2, () => {
    if (showResults && search.hasNextPage && !search.isFetchingNextPage && !search.isFetchNextPageError) void search.fetchNextPage({ cancelRefetch: false });
  });
  const hasNoResults = showResults && matchingProducts.length === 0;
  // The history chip shows the first product that search found.
  const first = showResults && matchingProducts[0] ? searchProductDisplay(matchingProducts[0]) : undefined;
  const firstImage = first?.imageUrls?.[0] || first?.imageUrl;
  if (!storeId && firstImage) {
    const pictured = withRecentImage(recentSearches, trimmedQuery, firstImage);
    if (pictured !== recentSearches) setRecentSearches([...pictured]);
  }
  useEffect(() => {
    if (!storeId && recentSearches.length) void persistRecentSearches(recentSearches);
  }, [storeId, recentSearches]);

  return (
    <View className="flex-1 bg-white">
      {/* Home (still mounted underneath this pushed screen) sets its own
          StatusBar to style="light" (white icons, for its own dark
          gradient header) — expo-status-bar's style is one global native
          call, not scoped per screen, so without this override Search's
          own white bg was left with white-on-white icons. */}
      <StatusBar style="dark" />
      <SearchHeader placeholderText={storeId ? `Search ${route.params?.storeName ?? "this store"}` : undefined} value={query} onChangeText={setQuery} onBack={() => navigation.goBack()} onSubmit={submit} />

      <View className="flex-1">
        <FlashList
          data={showResults ? matchingProducts : []}
          numColumns={2}
          keyExtractor={(product) => product.id}
          onEndReached={() => {
            if (showResults && search.hasNextPage && !search.isFetchingNextPage && !search.isFetchNextPageError) void search.fetchNextPage();
          }}
          onEndReachedThreshold={0.4}
          onViewableItemsChanged={loading.onViewableItemsChanged}
          viewabilityConfig={loading.viewabilityConfig}
          showsVerticalScrollIndicator={false}
          // Without this the first tap on a box only closes the keyboard.
          keyboardShouldPersistTaps="handled"
          // 15 (container) + 5 (cell/header) = 20px outer gutter (px-5), and a
          // 10px inter-column gap, matching the old flex-wrap grid's spacing.
          contentContainerStyle={{ paddingHorizontal: 15, paddingBottom: listBottomPadding }}
          ListHeaderComponent={
            showResults ? (
              <View style={{ paddingHorizontal: 5 }}>
                {matchingProducts.length > 0 ? (
                  <Text className="mb-4 pt-8 text-[18px] font-bold tracking-tight text-ink/90">{translateUI("ui.4edc8bfafc6bd936", undefined, "Products")}</Text>
                ) : null}
              </View>
            ) : null
          }
          ListEmptyComponent={
            // Browse content stays under the typing suggestions panel.
            !isSearching || !submitted ? (
              // Cancel the grid's 15px side padding: suggestions own their
              // gutter and their rows bleed to the screen edge.
              <View style={{ marginHorizontal: -15 }}>
                <>{storeId ? <Text className="px-5 py-8 text-sm text-ink/60">{translateUI("ui.ec2678f86d68bfeb", undefined, "Search products in this store.")}</Text> : (
                  <>
                    <SearchChips recentSearches={recentSearches} onPickTerm={pickChip} onClearRecent={clearRecent} />
                    <SearchSuggestions />
                  </>
                )}</>
              </View>
            ) : search.isError ? (
              <View className="items-center gap-3 px-6 py-12">
                <Text className="text-center text-base text-ink/60">{translateUI("ui.ba812a71efc131ac", undefined, "We couldn’t load results. Check your connection and retry.")}</Text>
                <Pressable accessibilityRole="button" onPress={() => void search.refetch()} className="rounded-xl bg-primary px-5 py-3"><Text className="font-bold text-white">{translateUI("ui.f468ed38f202c600", undefined, "Retry search")}</Text></Pressable>
              </View>
            ) : isLoadingProducts || search.isDebouncing ? (
              <ScreenSkeleton columns={2} label={translateUI("ui.3960b93d36cb3b86", undefined, "Loading search results")} />
            ) : hasNoResults ? (
              <View className="items-center px-6 pt-16">
                <Text className="text-center text-[15px] font-medium text-ink/50">{translateUI("ui.7c714a9b9f12dd46", undefined, "No results for \"")}{trimmedQuery}&quot;</Text>
              </View>
            ) : null
          }
          ListFooterComponent={search.isFetchingNextPage ? <ActivityIndicator className="py-4" color="#155DFC" /> : null}
          renderItem={({ item, index }: { item: Product; index: number }) => {
            const availability = productAvailability(item);
            return (
              <View style={{ flex: 1, paddingHorizontal: 5, paddingBottom: 20 }}>
                <ImageRequestPriorityBoundary priority={loading.visibleIndices.has(index) ? 'high' : 'low'}>
                <ProductCard
                  product={item}
                  widthClassName="w-full"
                  estimatedMinutes={estimatedMinutes}
                  categoryWindows={categoryWindows}
                  isAvailable={availability.isAvailable}
                  availabilityLabel={availability.label}
                />
                </ImageRequestPriorityBoundary>
              </View>
            );
          }}
        />
        {/* Typing suggestions: a capped-height panel floating under the
            search bar, so the page stays visible below it. */}
        {isSearching && !submitted ? (
          <View className="absolute left-4 right-4 top-0 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white"
            style={{ maxHeight: TYPEAHEAD_MAX_HEIGHT }}>
            <ScrollView keyboardShouldPersistTaps="handled" bounces={false}>
              <SearchTypeahead query={query} suggestions={suggestions} onPick={pickSuggestion} onSearch={submit} />
            </ScrollView>
          </View>
        ) : null}
      </View>
    </View>
  );
}
