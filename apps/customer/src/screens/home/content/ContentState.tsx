import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { Pressable, View } from 'react-native';
import { BrowseLoadingText } from '../loading/BrowseLoadingText';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../../navigation/types';

export function ContentState({
  hasLocation = true,
  isLoading,
  isError,
  retry,
  emptyMessage = 'No available products nearby right now.',
  loadingMessage,
}: {
  hasLocation?: boolean;
  isLoading: boolean;
  isError: boolean;
  retry: () => void;
  emptyMessage?: string;
  loadingMessage?: string;
}) {
  useLanguageRender();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const action = !hasLocation
    ? () => navigation.navigate('SelectLocation')
    : isError
      ? retry
      : undefined;
  if (hasLocation && isLoading) return <BrowseLoadingText message={loadingMessage} />;
  return (
    <View className="mx-5 items-center gap-3 rounded-2xl border border-ink/10 px-5 py-6">
      <>
          <Text className="text-center text-sm text-ink/60">
            {!hasLocation
              ? translateUI("ui.481665a0a4d21681", undefined, "Choose your delivery address to see what is available nearby.")
              : isError
                ? translateUI("ui.aba2b27d931354f3", undefined, "We couldn’t load this content. Please try again.")
                : emptyMessage}
          </Text>
          {action && (
            <Pressable
              accessibilityRole="button"
              onPress={action}
              className="min-h-11 justify-center rounded-full bg-primary px-5"
            >
              <Text className="text-sm font-semibold text-white">
                {!hasLocation ? translateUI("ui.83bbbb83cfbe9867", undefined, "Choose location") : translateUI("ui.d8b8392e2c542950", undefined, "Try again")}
              </Text>
            </Pressable>
          )}
      </>
    </View>
  );
}
