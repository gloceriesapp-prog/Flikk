import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { SectionTitle } from '../../components/SectionTitle';
import type { FreshSectionBandStyle } from '../../../../../../../packages/home-content/freshCatalogueBands.js';

const PALETTE = {
  green: { background: '#E6F1DF', ink: '#3C7648', line: '#C5DABC' },
  aqua: { background: '#E1F3EF', ink: '#3B8581', line: '#BEDFD8' },
  'village-roots': { background: '#F6EADB', ink: '#9C563C', line: '#E8CDB5' },
};
// Decoration belongs to the section heading; product cards retain their shared
// component, image sizing, title layout, stock guards and cart controls.
export function FreshCatalogueBand({ band, title, subtitle, onSeeAll }: {
  band: FreshSectionBandStyle; title: string; subtitle: string; onSeeAll?: () => void;
}) {
  const palette = PALETTE[band];
  return <View testID={`fresh-catalogue-band-${band}`} style={{ marginHorizontal: 12, marginBottom: 20, borderRadius: 20, overflow: 'hidden', paddingTop: 16, backgroundColor: palette.background, borderWidth: 1, borderColor: palette.line }}>
    <Svg accessible={false} pointerEvents="none" width={100} height={84} viewBox="0 0 100 84" style={{ position: 'absolute', right: 4, bottom: -6, opacity: 0.14 }}>
      {band === 'village-roots' ? <>
        <Path d="M12 40L49 13L88 40Z" fill={palette.ink} />
        <Path d="M23 43H77V77H23ZM44 55H57V77H44Z" fill={palette.ink} fillRule="evenodd" />
        <Path d="M24 32L61 32M32 25L68 25M40 19L75 44M24 29L59 53" stroke={palette.background} strokeWidth={2} />
      </> : band === 'green' ? <>
        <Path d="M49 78C43 39 53 20 84 10C90 49 66 66 49 78ZM45 61C17 60 8 39 11 17C36 22 48 36 45 61Z" fill={palette.ink} />
        <Path d="M49 79L75 24M46 66L22 30" stroke={palette.background} strokeWidth={2} />
      </> : <>
        <Path d="M37 76C16 69 17 52 30 38C39 28 34 24 42 16C52 14 56 21 51 28C47 35 60 40 66 53C74 75 52 81 37 76Z" fill={palette.ink} />
        <Path d="M6 76Q26 67 46 76T94 76M10 82Q30 73 50 82T98 82" stroke={palette.ink} strokeWidth={2} fill="none" />
        <Circle cx={77} cy={27} r={6} fill={palette.ink} />
      </>}
    </Svg>
    <SectionTitle subtitle={subtitle} onSeeAll={onSeeAll}>{title}</SectionTitle>
  </View>;
}
