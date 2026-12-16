import Svg, { Circle, Path } from 'react-native-svg';
import type { JalebiArtworkKind } from './data';

export const JALEBI_SPIRAL =
  'M133 81C133 48 108 25 78 25C47 25 24 49 24 79C24 108 46 130 75 130C100 130 119 110 119 85C119 62 102 45 80 45C60 45 45 61 45 80C45 98 58 111 75 111C91 111 101 99 101 85C101 73 92 65 81 65C71 65 64 72 64 81C64 89 69 93 76 93C83 93 86 88 86 82';

export function JalebiArtwork({ kind }: { kind: JalebiArtworkKind }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 160 160" accessible={false}>
      {kind === 'badusha' ? (
        <>
          <Circle cx={80} cy={80} r={46} fill="#E2A54E" />
          <Circle cx={64} cy={62} r={13} fill="#F1C783" />
          <Path d="M72 90Q81 81 89 90" stroke="#C68B3E" strokeWidth={7} strokeLinecap="round" />
          {[
            [52, 48],
            [61, 52],
            [48, 58],
            [97, 73],
            [106, 79],
            [101, 90],
            [90, 105],
            [80, 113],
            [70, 115],
          ].map(([cx, cy], i) => (
            <Circle key={i} cx={cx} cy={cy} r={2.5} fill="#C58B3A" />
          ))}
        </>
      ) : (
        <Path
          d={JALEBI_SPIRAL}
          fill="none"
          stroke={kind === 'jahangir' ? '#E94F1D' : '#F28B00'}
          strokeWidth={10}
          strokeLinecap="round"
        />
      )}
    </Svg>
  );
}
