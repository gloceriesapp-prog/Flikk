import { PremiumDesignedProductBand, viewAllColors } from './PremiumDesignedProductBand';
import { nonVegBandArtwork } from '../../../../../../packages/home-content/nonVegBandArtwork.js';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { IconlyChevronRight } from '../../../components/icons/iconly';
import { AppImage } from '../../../components/AppImage';
import { SectionTitle } from '../components/SectionTitle';
import type { HomeContentSection } from './contracts';

const defaultArtwork = {
  chicken: require('../../../../assets/illustrations/non-veg-bands/chicken.png'),
  boat: require('../../../../assets/illustrations/non-veg-bands/boat.png'),
  eggs: require('../../../../assets/illustrations/non-veg-bands/eggs.png'),
};

/** Artwork stays in its own column so long/localised titles cannot overlap it. */
export function DesignedProductBand({ section, productCount, onSeeAll, children }: {
  section: HomeContentSection; productCount?: number; onSeeAll?: () => void; children: ReactNode;
}) {
  const [failed, setFailed] = useState<string>();
  const preset = nonVegBandArtwork(section.id);
  const customArtwork = section.imageUrl && failed !== section.imageUrl;
  const source = customArtwork ? { uri: section.imageUrl } : preset ? defaultArtwork[preset] : undefined;
  const artwork = Boolean(source);
  const viewAll = viewAllColors(section.viewAllColor);
  if (section.bandTheme) return <PremiumDesignedProductBand section={{ ...section, bandTheme: section.bandTheme }} productCount={productCount} onSeeAll={onSeeAll}>{children}</PremiumDesignedProductBand>;
  return <View style={{ backgroundColor: section.backgroundColor || '#FBE0C2', marginVertical: 16, paddingTop: 24, paddingBottom: 24, overflow: 'hidden' }}>
    <View testID="band-header" style={{ overflow: 'hidden', flexDirection: 'row', alignItems: 'center', minHeight: artwork ? 88 : undefined, marginBottom: 12 }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <SectionTitle subtitle={section.subtitle} textColor={section.textColor || '#7A2E10'} showAction={false}>{section.title}</SectionTitle>
      </View>
      {artwork ? <AppImage testID="band-header-artwork" source={source!} resizeMode="contain" accessible={false}
        style={{ width: '36%', aspectRatio: customArtwork ? section.imageAspectRatio : 1.5, maxHeight: 96, marginRight: 0 }}
        onError={() => { if (customArtwork) setFailed(section.imageUrl); }} /> : null}
    </View>
    <View testID="band-content">{children}</View>
    {onSeeAll ? <Pressable accessibilityRole="button" accessibilityLabel={`View all ${section.title}`} onPress={onSeeAll}
      style={{ backgroundColor: viewAll.bg }}
      className="mx-4 mt-5 min-h-[48px] flex-row items-center justify-center gap-2 rounded-2xl px-4 py-3 active:opacity-85">
      <Text className="text-[15px] font-semibold" style={{ color: viewAll.fg }}>View All</Text>
      <IconlyChevronRight size={18} color={viewAll.fg} />
    </Pressable> : null}
  </View>;
}
