import { headerBannerBackground } from '../header-theme/homeHeaderPalette';
import { quickCategoryBannerImage } from '../../../../../../packages/home-content/quickCategoryBanners.js';
import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { BrowseLoadingText, BROWSE_LOADING_COPY } from '../loading/BrowseLoadingText';
import { Pressable, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { ScreenStatusBar as StatusBar } from '../../../components/ScreenStatusBar';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useIsFocused } from '@react-navigation/native';
import type { AppStackParamList } from '../../../navigation/types';
import { useHomeTabs } from '../data/useHomeTabs';
import { SlidingBannerRow } from '../sliding-banners/SlidingBannerRow';
import { useSlidingRows } from '../sliding-banners/useSlidingBanners';
import { HomeCategoryContent, homeCategoryKind } from './HomeCategoryContent';
import { useHomeBrowseScroll } from './useHomeBrowseScroll';
import { FloatingBackButton } from './components/FloatingBackButton';
import { HomeCategoryBanner } from './components/HomeCategoryBanner';
import { storageUrl } from '../../../utils/storageUrl';
import { useAppConfig, useCopyImage } from '../../../api/appConfig';
import type { ComponentProps } from 'react';

const GROCERY_HEADER_IMAGE_URI =
  storageUrl('Images/Royal%20Blue%20Tote%20of%20Indian%20Groceries.png');
const CATEGORY_BANNERS: Partial<Record<string, Pick<ComponentProps<typeof HomeCategoryBanner>, 'imageAsset' | 'bottomEdge'>>> = {
  festival: { imageAsset: require('../../../../assets/illustrations/diwali-section.webp'), bottomEdge: 'festival' },
  regional: { imageAsset: require('../../../../assets/illustrations/Village-section.webp'), bottomEdge: 'regional' },
  meat: { imageAsset: require('../../../../assets/illustrations/meat-section-banner.webp'), bottomEdge: 'straight' },
  fresh: { imageAsset: require('../../../../assets/illustrations/Village-section.webp'), bottomEdge: 'straight' },
};

export function HomeCategoryScreen({ route, navigation }: NativeStackScreenProps<AppStackParamList, 'HomeCategory'>) {
  useLanguageRender();
  const isFocused = useIsFocused();
  const tabs = useHomeTabs();
  const sourceTab = (tabs.data ?? []).find((item) => item.id === route.params.tabId);
  const { copy } = useAppConfig();
  const slidingRows = useSlidingRows(route.params.tabId);
  const override = sourceTab ? quickCategoryBannerImage(copy, sourceTab) : undefined;
  const tab = sourceTab && override ? { ...sourceTab, headerImageUrl: override } : sourceTab;
  const categoryKind = tab ? homeCategoryKind(tab) : undefined;
  const isFestival = categoryKind === 'festival';
  const isMeat = categoryKind === 'meat' || categoryKind === 'meat-fish';
  const banner = CATEGORY_BANNERS[isMeat ? 'meat' : categoryKind ?? ''];
  const hasStraightHeader = [tab?.name, tab?.label].some((name) =>
    ['chicken', 'dairy'].includes(name?.trim().toLowerCase() ?? ''),
  );
  const { scrollHandler } = useHomeBrowseScroll();
  // Admin App content: home.groceries.headerImageUrl.
  const groceryHeaderImage = useCopyImage('home.groceries.headerImageUrl', GROCERY_HEADER_IMAGE_URI);

  return (
    <View className="flex-1 bg-white">
      {isFocused && <StatusBar style="dark" />}
      <Animated.ScrollView className="flex-1" contentContainerClassName="pb-28" contentInsetAdjustmentBehavior="never" automaticallyAdjustContentInsets={false} onScroll={scrollHandler} scrollEventThrottle={16} bounces={false} overScrollMode="never">
        <HomeCategoryBanner
          imageAsset={banner?.imageAsset ?? require('../../../../assets/illustrations/diwali-section.webp')}
          bottomEdge={hasStraightHeader ? 'straight' : banner?.bottomEdge}
          imageUri={tab?.headerImageUrl || (isFestival ? tab?.festival?.headerImageUri ?? undefined : categoryKind === 'groceries' ? groceryHeaderImage : undefined)}
          fallbackImageUri={categoryKind === 'groceries' ? groceryHeaderImage : undefined}
          backgroundColor={tab ? headerBannerBackground(tab) : undefined}
          imageFit={isFestival ? 'contain' : 'cover'}
          seamless={isFestival}
        />
        {tab ? (
          <>
            {slidingRows.filter((row) => row.placement !== 'bottom').map((row) => <SlidingBannerRow key={row.id} row={row} />)}
            <HomeCategoryContent key={tab.id} tab={tab} />
            {slidingRows.filter((row) => row.placement === 'bottom').map((row) => <SlidingBannerRow key={row.id} row={row} />)}
          </>
        ) : (
          <View className="items-center gap-4 px-6 py-16">
            {tabs.isResolvingTabs ? (
              <BrowseLoadingText message={BROWSE_LOADING_COPY.all} />
            ) : (
              <>
                <Text className="text-center text-sm text-ink/60">{tabs.hasTabLoadError ? translateUI("ui.cc151d9d543211fe", undefined, "We couldn’t load this category.") : translateUI("ui.6af8e6c97ee422e5", undefined, "This category is no longer available.")}</Text>
                <Pressable accessibilityRole="button" onPress={tabs.hasTabLoadError ? tabs.retryTabs : () => navigation.goBack()} className="min-h-11 justify-center rounded-2xl bg-[#F3F4F6] px-5">
                  <Text className="font-semibold text-ink">{tabs.hasTabLoadError ? translateUI("ui.d8b8392e2c542950", undefined, "Try again") : translateUI("ui.eec78426776352f1", undefined, "Back to Home")}</Text>
                </Pressable>
              </>
            )}
          </View>
        )}
      </Animated.ScrollView>
      {/* Artwork starts at the screen edge; only the floating control is
          inset below the status bar. Keep Back available while scrolling. */}
      <FloatingBackButton onPress={() => navigation.goBack()} />
    </View>
  );
}
