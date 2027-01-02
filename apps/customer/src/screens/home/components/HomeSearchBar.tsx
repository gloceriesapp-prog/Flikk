import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
// Not a real text input — tapping it navigates to the dedicated Search
// screen (screens/search/SearchScreen.tsx), which owns the actual typing.
// A persistent border keeps the white surface visible over the scrolling blur.
// Only the product hint rolls; the word Search remains fixed.

import { Search01Icon } from '@hugeicons/core-free-icons';
import { Pressable, View } from 'react-native';
import { useCopy } from '../../../api/appConfig';
import { AppIcon } from '../../../components/AppIcon';
import { colors } from '../../../theme/tokens';
import { RotatingSearchHint } from './RotatingSearchHint';

interface Props {
  onPress: () => void;
  // Override the default border (e.g. StoreHeader passes a gray-200 border for
  // its white scrolled header). Defaults to the Home header's own light border.
  borderClassName?: string;
  // Home's white header sheet uses a grey filled pill instead of white.
  surfaceClassName?: string;
  // A tinted, fully rounded pill (deal grid skin).
  surfaceColor?: string;
}

export function HomeSearchBar({ onPress, borderClassName = 'border-[0.7px] border-[#B9C3CC]', surfaceClassName = 'bg-white', surfaceColor }: Props) {
  useLanguageRender();
  // Admin App content: home.search.placeholder replaces the rolling hints.
  const placeholder = useCopy('home.search.placeholder');
  return (
    <View className="mt-1.5 w-full">
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={translateUI("ui.c65cb6b210b9b6fc", undefined, "Search products")}
        className={`h-[52px] w-full flex-row items-center rounded-[17px] ${borderClassName} ${surfaceClassName} px-4 active:opacity-80`}
        style={surfaceColor ? { backgroundColor: surfaceColor, borderRadius: 26, borderColor: 'rgba(0,0,0,0.08)' } : undefined}
      >
        <View className="pr-2">
          <AppIcon
            icon={Search01Icon}
            size={18}
            color={colors.ink}
          />
        </View>

        <View className="flex-1">
          {placeholder ? (
            <Text numberOfLines={1} className="text-[17.5px] font-medium text-ink/55">{placeholder}</Text>
          ) : <RotatingSearchHint />}
        </View>
      </Pressable>
    </View>
  );
}