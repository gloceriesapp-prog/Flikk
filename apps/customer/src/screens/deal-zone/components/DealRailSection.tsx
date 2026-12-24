import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { IconlyChevronRight } from '../../../components/icons/iconly';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { APP_FONT } from '../../../theme/fonts';
import { actionColors } from '../../../theme/tokens';
import { HORIZONTAL_PRODUCT_CARD_GAP } from '../../home/products/horizontalProductLayout';
import type { DealZoneItem, DealZoneSection } from '../useDealZone';
import { DealProductCard } from './DealProductCard';

interface Props {
  section: DealZoneSection;
  cardWidth: number;
  onViewAll: (section: DealZoneSection) => void;
  onPressItem: (item: DealZoneItem) => void;
}

export function DealRailSection({ section, cardWidth, onViewAll, onPressItem }: Props) {
  if (!section.items.length) return null;

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <View style={styles.titles}>
          <Text numberOfLines={1} style={styles.title}>{section.title}</Text>
          {!!section.subtitle && (
            <Text numberOfLines={1} style={styles.subtitle}>{section.subtitle}</Text>
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`View all ${section.title}`}
          hitSlop={8}
          onPress={() => onViewAll(section)}
          style={styles.viewAll}
        >
          <Text style={styles.viewAllText}>View All</Text>
          <IconlyChevronRight size={14} color={actionColors.fill} />
        </Pressable>
      </View>

      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never"
        data={section.items}
        keyExtractor={(entry) => entry.product.id}
        contentContainerStyle={styles.rail}
        initialNumToRender={4}
        windowSize={3}
        snapToInterval={cardWidth + HORIZONTAL_PRODUCT_CARD_GAP}
        snapToAlignment="start"
        decelerationRate="fast"
        renderItem={({ item }) => (
          <DealProductCard item={item} width={cardWidth} onPress={onPressItem} />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingTop: 18,
    paddingBottom: 6,
    backgroundColor: '#FFFFFF',
  },
  header: {
    paddingHorizontal: 16,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  titles: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontFamily: APP_FONT.bold,
    fontSize: 20,
    lineHeight: 24,
    letterSpacing: -0.4,
    color: '#000000',
    includeFontPadding: false,
  },
  subtitle: {
    marginTop: 4,
    fontFamily: APP_FONT.medium,
    fontSize: 13.5,
    lineHeight: 18,
    color: '#6E7178',
    includeFontPadding: false,
  },
  viewAll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  viewAllText: {
    fontFamily: APP_FONT.semibold,
    fontSize: 13.5,
    color: actionColors.fill,
    includeFontPadding: false,
  },
  rail: {
    paddingHorizontal: 16,
    gap: HORIZONTAL_PRODUCT_CARD_GAP,
  },
});
