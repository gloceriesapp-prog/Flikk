import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import {
  translateCopy,
  translateUI,
  useLanguageRender,
} from '../../../features/language/translate';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AppImage } from '../../../components/AppImage';
import { useSectionHeading } from '../section-heading/SectionHeadingScope';

export const SECTION_TITLE_TEXT_CLASS =
  'text-[20px] leading-[24px] font-bold tracking-tight text-[#293242]';

// Optional image never reserves an empty box. The text column shrinks/wraps
// before the action, preserving the 44dp tap target on small screens.
export function SectionTitle({
  children,
  subtitle,
  imageUrl,
  onSeeAll,
}: {
  children: React.ReactNode;
  subtitle?: string | null;
  imageUrl?: string;
  onSeeAll?: () => void;
}) {
  useLanguageRender();
  const { settings, action } = useSectionHeading();
  const rawTitle = settings?.title || children;
  const rawSub = settings?.subtitle || subtitle;
  const title = typeof rawTitle === 'string' ? translateCopy(rawTitle) : rawTitle;
  const sub = rawSub ? translateCopy(rawSub) : undefined;
  const image = settings?.imageUrl || imageUrl;
  const [failed, setFailed] = useState<string>();
  const open = settings?.showSeeAll === false ? undefined : (onSeeAll ?? action);
  return (
    <View className="mb-5 flex-row items-center gap-2 px-4">
      {image && failed !== image ? (
        <LinearGradient
          colors={['#ECECF5', '#B4B8CD']}
          style={{ width: 44, height: 44, borderRadius: 12, overflow: 'hidden', flexShrink: 0 }}
        >
          <AppImage
            source={{ uri: image }}
            style={{ width: 44, height: 44 }}
            resizeMode="contain"
            contentPosition="bottom center"
            accessible={false}
            transition={0}
            onError={() => setFailed(image)}
          />
        </LinearGradient>
      ) : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text accessibilityRole="header" numberOfLines={2} className={SECTION_TITLE_TEXT_CLASS}>
          {title}
        </Text>
        {sub ? (
          <Text
            numberOfLines={2}
            className="mt-0.5 text-[14px] leading-[18px] font-medium text-[#64708A]"
          >
            {sub}
          </Text>
        ) : null}
      </View>
      {open ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={translateUI('home.section.seeAll', undefined, 'See all')}
          onPress={open}
          hitSlop={4}
          style={{
            minHeight: 44,
            minWidth: 52,
            maxWidth: '30%',
            justifyContent: 'center',
            alignItems: 'flex-end',
          }}
        >
          <Text className="text-[16px] font-semibold text-[#174EA6]">
            {translateUI('home.section.seeAll', undefined, 'See all')}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
