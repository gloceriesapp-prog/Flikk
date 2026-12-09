import { Pressable, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AppImage } from '../../../../components/AppImage';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../features/language/translate';
import type { SweetsCategoryId } from '../sweetsCategories';
import { AppIcon } from '../../../../components/AppIcon';
import { SWEETS_TAB } from '../../data/categoryTabs';

const CATEGORY_STYLE: Record<SweetsCategoryId, { ribbon: string; tint: string }> = {
  kaju: { ribbon: 'KAJU', tint: '#FFF4DF' },
  'mysore-pak': { ribbon: 'CLASSIC', tint: '#FFF0CC' },
  laddu: { ribbon: 'LADDU', tint: '#FFF0E4' },
  bengali: { ribbon: 'BENGALI', tint: '#FFE9F1' },
  jalebi: { ribbon: 'JALEBI', tint: '#FFF1D9' },
  'burfi-peda': { ribbon: 'BURFI', tint: '#EDF5E8' },
};

export function SweetsCategoryCard({
  id,
  title,
  startingPrice,
  selected,
  imageUrl,
  onPress,
}: {
  id: SweetsCategoryId;
  title: string;
  startingPrice?: number;
  selected: boolean;
  imageUrl?: string;
  onPress: () => void;
}) {
  const { ribbon, tint } = CATEGORY_STYLE[id];
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={translateCopy(title)}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{ width: '100%', marginTop: 42, overflow: 'visible' }}
    >
      <LinearGradient
        colors={[tint, '#FFFFFF', '#FFFFFF']}
        locations={[0, 0.6, 1]}
        style={{
          height: 132,
          borderRadius: 24,
          borderWidth: 1.5,
          borderColor: selected ? '#A70D49' : '#E9C6D4',
          paddingTop: 60,
          paddingHorizontal: 7,
          paddingBottom: 12,
          justifyContent: 'flex-end',
        }}
      >
        <View style={{ height: 36, justifyContent: 'flex-end' }}>
          <Text
            numberOfLines={2}
            style={{
              color: '#65112F',
              fontSize: 14,
              lineHeight: 18,
              fontWeight: '700',
              textAlign: 'center',
            }}
          >
            {translateCopy(title)}
          </Text>
        </View>
        {startingPrice != null && (
          <Text
            numberOfLines={1}
            style={{
              marginTop: 1,
              color: '#A70D49',
              fontSize: 14,
              lineHeight: 18,
              fontWeight: '700',
              textAlign: 'center',
            }}
          >
            <Text style={{ fontSize: 11, fontWeight: '500' }}>{translateCopy('from')} </Text>₹
            {startingPrice.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </Text>
        )}
      </LinearGradient>
      <View
        pointerEvents="none"
        testID={`sweet-category-image-${id}`}
        style={{
          position: 'absolute',
          top: -42,
          zIndex: 1,
          left: 0,
          right: 0,
          height: 86,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={{
            position: 'absolute',
            bottom: 9,
            width: 54,
            height: 7,
            borderRadius: 27,
            backgroundColor: 'rgba(101,17,47,0.09)',
          }}
        />
        {imageUrl ? (
          <AppImage
            source={{ uri: imageUrl }}
            resizeMode="contain"
            style={{ width: '90%', height: 86 }}
            accessible={false}
          />
        ) : (
          <AppIcon icon={SWEETS_TAB.icon} size={72} color="#A70D49" />
        )}
      </View>
      <View pointerEvents="none" style={{ position: 'absolute', top: 40, left: -3 }}>
        <View
          style={{
            backgroundColor: '#A70D49',
            borderTopRightRadius: 5,
            borderBottomRightRadius: 5,
            paddingHorizontal: 6,
            paddingVertical: 3,
          }}
        >
          <Text
            numberOfLines={1}
            style={{ color: '#FFFFFF', fontSize: 9, lineHeight: 12, fontWeight: '800' }}
          >
            {translateCopy(ribbon)}
          </Text>
        </View>
        <View
          style={{ width: 3, height: 4, backgroundColor: '#6E1235', borderBottomLeftRadius: 3 }}
        />
      </View>
    </Pressable>
  );
}
