import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { AppImage } from '../../../components/AppImage';
import { IconlyCategory } from '../../../components/icons/iconly';
import { actionColors } from '../../../theme/tokens';
import { APP_FONT } from '../../../theme/fonts';
import { CATEGORY_RAIL_ITEM_HEIGHT } from '../categoryLayout';
import type { DetailSubCategory } from '../types';

export function SubCategorySidebarItem({ subCategory, isSelected, onPress }: {
  subCategory: DetailSubCategory; isSelected: boolean; onPress: () => void;
}) {
  const disabled=subCategory.itemCount===0;
  return <Pressable accessibilityRole="button" accessibilityLabel={subCategory.label} accessibilityState={{ selected: isSelected,disabled }} disabled={disabled} onPress={onPress} style={[styles.item,disabled&&{opacity:0.45}]}>
    <View style={[styles.photo, isSelected && styles.selectedPhoto]}>
      {subCategory.id === 'top-deals' ? <Svg width={31} height={31} viewBox="0 0 32 32" fill="none" accessible={false}>
        <Path d="m8 26 16-20" stroke={actionColors.fill} strokeWidth={3.5} strokeLinecap="round" />
        <Circle cx={9} cy={9} r={4} stroke="#262B31" strokeWidth={3} /><Circle cx={23} cy={23} r={4} stroke="#262B31" strokeWidth={3} />
      </Svg> : subCategory.imageUrl ? <AppImage source={{ uri: subCategory.imageUrl }} style={styles.image} resizeMode="contain" />
        : <IconlyCategory size={29} color={isSelected ? actionColors.fill : '#92989F'} />}
    </View>
    <Text numberOfLines={2} style={[styles.label, isSelected && styles.selectedLabel]}>{subCategory.label}</Text>
    {isSelected && <View pointerEvents="none" style={styles.indicator} />}
  </Pressable>;
}
const styles = StyleSheet.create({
  item: { height: CATEGORY_RAIL_ITEM_HEIGHT, alignItems: 'center', gap: 6, paddingHorizontal: 4, paddingVertical: 7 },
  photo: { width: 50, height: 58, borderRadius: 13, borderWidth: 1, borderColor: '#EFF0F2', backgroundColor: '#FAFAFB', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  selectedPhoto: { borderColor: actionColors.fill, backgroundColor: '#FFF1F4' },
  image: { width: 47, height: 53 },
  label: { minHeight: 30, textAlign: 'center', fontFamily: APP_FONT.semibold, fontSize: 12, lineHeight: 15, color: '#70747A' },
  selectedLabel: { color: actionColors.fill },
  indicator: { position: 'absolute', right: 0, top: 7, width: 3, height: 58, borderTopLeftRadius: 3, borderBottomLeftRadius: 3, backgroundColor: actionColors.fill },
});
