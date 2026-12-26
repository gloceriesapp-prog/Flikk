import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInRight } from 'react-native-reanimated';
import { AppImage } from '../../../components/AppImage';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../../features/language/translate';
import type { AppStackParamList } from '../../../navigation/types';
import { APP_FONT } from '../../../theme/fonts';
import { ANDROID_SECTION_HEADING } from '../../../theme/typography';
import { categoryCardSize } from '../category-cards/categoryCardLayout';
import { useNammaBrands } from './useNammaBrands';

const TINTS = [['#FFF6DA', '#FFE7A3'], ['#E6F1FF', '#CBE0FF'], ['#FFEDE6', '#FFD3C2'], ['#E7F6E4', '#CBEBC5']] as const;

// Brand cards; each opens that brand's own page with all its products.
export function NammaBrandsRow() {
  useLanguageRender();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const size = categoryCardSize(useWindowDimensions().width);
  const brands = useNammaBrands();
  if (!brands.length) return null;

  return (
    <View testID="home-namma-brands" className="bg-white" style={styles.root}>
      <Text accessibilityRole="header" style={[styles.heading, ANDROID_SECTION_HEADING]}>{translateUI('home.nammaBrands.title', undefined, 'Namma Brands')}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={size.width + size.gap}
        contentContainerStyle={{ paddingHorizontal: size.inset, gap: size.gap }}>
        {brands.map(({ brand, photoUrl, logoUrl, pill }, index) => (
          <Animated.View key={brand.id} entering={FadeInRight.delay(Math.min(index, 4) * 70).duration(300)}>
            <Pressable testID={`namma-brand-${brand.id}`} accessibilityRole="button" accessibilityLabel={brand.name}
              onPress={() => navigation.navigate('BrandProducts', { brand })} style={{ width: size.width, height: size.height }}>
              {({ pressed }) => (
                <View style={[styles.frame, pressed && styles.pressed]}>
                  <View style={styles.face}>
                    <LinearGradient colors={[...TINTS[index % TINTS.length]!]} style={StyleSheet.absoluteFill} />
                    <AppImage source={{ uri: photoUrl }} contentFit="contain" style={[styles.photo, pill ? styles.abovePill : null]} hintWidthDp={size.width} />
                    <View style={styles.tab}>
                      {logoUrl ? <AppImage source={{ uri: logoUrl }} contentFit="contain" style={styles.logo} hintWidthDp={size.width} />
                        : <Text numberOfLines={1} adjustsFontSizeToFit style={styles.name}>{brand.name}</Text>}
                    </View>
                    {pill ? <View style={styles.pill}><Text numberOfLines={1} adjustsFontSizeToFit style={styles.pillText}>{pill}</Text></View> : null}
                  </View>
                </View>
              )}
            </Pressable>
          </Animated.View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingTop: 14, paddingBottom: 12 },
  heading: { fontFamily: APP_FONT.semibold, fontSize: 17, lineHeight: 22, color: '#101C10', paddingHorizontal: 16, marginBottom: 12 },
  pressed: { transform: [{ scale: 0.96 }] },
  frame: { flex: 1, borderRadius: 20, borderWidth: 1.5, borderColor: '#E3E5E9', padding: 2.5, backgroundColor: '#FFFFFF' },
  face: { flex: 1, borderRadius: 16, overflow: 'hidden' },
  tab: {
    position: 'absolute', top: 0, alignSelf: 'center', width: '82%', height: 32, paddingHorizontal: 6,
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderBottomLeftRadius: 14, borderBottomRightRadius: 14,
  },
  logo: { width: '100%', height: 24 },
  name: { textAlign: 'center', fontFamily: APP_FONT.semibold, fontSize: 13, lineHeight: 16, color: '#101C10' },
  photo: { position: 'absolute', left: 6, right: 6, bottom: 8, top: 36 },
  abovePill: { bottom: 28 },
  pill: { position: 'absolute', left: 5, right: 5, bottom: 5, borderRadius: 999, backgroundColor: '#FFFFFF', paddingVertical: 3, paddingHorizontal: 5, alignItems: 'center' },
  pillText: { fontFamily: APP_FONT.semibold, fontSize: 10.5, color: '#101C10' },
});
