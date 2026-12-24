import { nonVegBandArtwork } from '../../../../../../packages/home-content/nonVegBandArtwork.js';
import { useState, type ReactNode } from 'react';
import type { HomeContentSection } from './contracts';
import { DesignBand, type BandArtwork } from './design-band/DesignBand';
import { bandPalette } from './design-band/bandStyle';

const defaultArtwork = {
  chicken: require('../../../../assets/illustrations/non-veg-bands/chicken.png'),
  boat: require('../../../../assets/illustrations/non-veg-bands/boat.png'),
  eggs: require('../../../../assets/illustrations/non-veg-bands/eggs.png'),
};

// A band section's artwork: the Admin image fills the header; if it fails,
// or a themed band has none, the stable Non Veg sections keep their bundled
// illustration. The layout itself is design-band/DesignBand.tsx.
export function DesignedProductBand({ section, productCount, onSeeAll, children }: {
  section: HomeContentSection; productCount?: number; onSeeAll?: () => void; children: ReactNode;
}) {
  const [failed, setFailed] = useState<string>();
  const preset = nonVegBandArtwork(section.id);
  const custom = section.imageUrl && failed !== section.imageUrl ? section.imageUrl : undefined;
  const artwork: BandArtwork | undefined = custom ? { source: { uri: custom }, fill: 'cover', onError: () => setFailed(custom) }
    : preset && !section.bandTheme ? { source: defaultArtwork[preset], fill: 'contain' } : undefined;
  return <DesignBand section={section} palette={bandPalette(section)} artwork={artwork} productCount={productCount} onSeeAll={onSeeAll}>{children}</DesignBand>;
}
