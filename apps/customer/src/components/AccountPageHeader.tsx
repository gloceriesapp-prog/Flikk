import { translateCopy,useLanguageRender } from '../features/language/translate';
import { LocalizedText as Text } from "../features/language/LocalizedText";
import { PAGE_TITLE_CLASS_NAME } from '../theme/typography';
import { Pressable, View } from 'react-native';
import { IconlyArrowLeft } from './icons/iconly';
import { colors } from '../theme/tokens';

interface Props {
  title: string;
  onBack: () => void;
  backLabel?: string;
  align?: 'center' | 'left';
}

export function AccountPageHeader({ title, onBack, backLabel = 'Go back', align = 'center' }: Props) {
  useLanguageRender();
  const isLeft = align === 'left';
  return (
    <View className={`flex-row items-center gap-3 pb-3 pt-2 ${isLeft ? 'px-4' : 'px-5'}`}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={translateCopy(backLabel)}
        onPress={onBack}
        style={isLeft ? { width: 40, height: 40, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, shadowOffset: { width: 0, height: 1 }, elevation: 1 } : { borderColor: colors.divider }}
        className={isLeft
          ? 'items-center justify-center rounded-full bg-white active:opacity-70'
          : 'h-11 w-11 items-center justify-center rounded-full border bg-white active:opacity-70'}
      >
        <IconlyArrowLeft size={isLeft ? 19 : 21} color={isLeft ? '#1C1F26' : colors.ink} />
      </Pressable>
      <Text
        accessibilityRole="header"
        className={isLeft
          ? 'flex-1 text-[17px] font-bold tracking-[-0.2px] text-[#1C1F26]'
          : `${PAGE_TITLE_CLASS_NAME} flex-1 text-center leading-6 text-ink`}
      >
        {translateCopy(title)}
      </Text>
      {!isLeft ? <View className="w-11" /> : null}
    </View>
  );
}
