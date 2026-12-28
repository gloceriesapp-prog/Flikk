import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import {
  translateCopy,
  useLanguageRender,
} from '../../../features/language/translate';
import { createContext, useContext, useState } from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AppImage } from '../../../components/AppImage';
import { ANDROID_SECTION_HEADING, ANDROID_SECTION_SUBHEADING } from '../../../theme/typography';
import { SectionViewAll } from './SectionViewAll';
import { useSectionHeading } from '../section-heading/SectionHeadingScope';

// Inside a Home designed band the band draws the heading on its colour, so
// the section's own title steps aside.
export const BandHeadingContext = createContext(false);

export const SECTION_TITLE_TEXT_CLASS =
  'text-[20px] leading-[24px] font-bold tracking-tight text-black';

// Optional image never reserves an empty box. The text column shrinks/wraps
// before the action, preserving the 44dp tap target on small screens.
export function SectionTitle({
  children,
  subtitle,
  imageUrl,
  onSeeAll,
  textColor,
  showAction = true,
}: {
  children: React.ReactNode;
  subtitle?: string | null;
  imageUrl?: string;
  onSeeAll?: () => void;
  textColor?: string;
  showAction?: boolean;
}) {
  useLanguageRender();
  const { settings, action } = useSectionHeading();
  const rawTitle = settings?.title || children;
  const rawSub = settings?.subtitle || subtitle;
  const title = typeof rawTitle === 'string' ? translateCopy(rawTitle) : rawTitle;
  const sub = rawSub ? translateCopy(rawSub) : undefined;
  const image = settings?.imageUrl || imageUrl;
  const [failed, setFailed] = useState<string>();
  const inBand = useContext(BandHeadingContext);
  const open = !showAction || settings?.showSeeAll === false ? undefined : (onSeeAll ?? action);
  if (inBand) return null;
  // View All sits on the title's line; an image centres the whole row.
  return (
    <View className={`mb-5 flex-row gap-2 px-4 ${image ? 'items-center' : 'items-start'}`}>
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
        <Text accessibilityRole="header" numberOfLines={2} className={SECTION_TITLE_TEXT_CLASS} style={[ANDROID_SECTION_HEADING, textColor ? { color: textColor } : null]}>
          {title}
        </Text>
        {sub ? (
          <Text
            numberOfLines={2}
            style={[ANDROID_SECTION_SUBHEADING, textColor ? { color: textColor } : null]}
            className="mt-1 text-[13.5px] leading-[18px] font-medium text-[#6E7178]"
          >
            {sub}
          </Text>
        ) : null}
      </View>
      {open ? <SectionViewAll onPress={open} /> : null}
    </View>
  );
}
