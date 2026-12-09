import { APP_FONT } from '../../../../theme/fonts';
import { LocalizedText as Text } from "../../../../features/language/LocalizedText";
import { Pressable, View } from 'react-native';
import { AppImage } from '../../../../components/AppImage';
import { hasContentSelection, type HomeContentItem, type HomeContentSection } from '../../content/contracts';

// Matches the bottom edge of the Christmas welcome artwork. Admin can
// override the section colour when replacing that artwork.
export function FestivalFeatureCards({ section, onOpen }: { section: HomeContentSection; onOpen: (item: HomeContentItem) => void }) {
  const cards = section.items.filter(item => item.enabled).slice(0, 3);
  if (!cards.length) return null;
  return <View testID="christmas-feature-cards" style={{ backgroundColor: section.backgroundColor || '#760E12', paddingHorizontal: 14, paddingTop: 12, paddingBottom: 18, flexDirection: 'row', gap: 9 }}>
    {cards.map(item => {
      const linked = hasContentSelection(item.selection);
      return <Pressable key={item.id} accessibilityRole={linked ? 'button' : undefined} accessibilityLabel={item.title} accessibilityState={{ disabled: !linked }} disabled={!linked} onPress={() => onOpen(item)} style={{ flex: 1, minWidth: 0, overflow: 'hidden', borderRadius: 18, shadowOpacity: 0, elevation: 0, backgroundColor: item.backgroundColor || '#FFFFFF' }}>
        <View style={{ width: '100%', aspectRatio: 1.05, padding: 8 }}>
          {item.imageUrl ? <AppImage source={{ uri: item.imageUrl }} style={{ width: '100%', height: '100%' }} resizeMode="contain" accessible={false} /> : null}
        </View>
        <View style={{ minHeight: 46, paddingHorizontal: 6, paddingBottom: 10, justifyContent: 'flex-end' }}>
          <Text numberOfLines={2} style={{ color: '#17221A', textAlign: 'center', fontSize: 13, lineHeight: 16, fontFamily: APP_FONT.semibold }}>{item.title}</Text>
        </View>
      </Pressable>;
    })}
  </View>;
}
