import Svg, { Ellipse, G, Path, Rect } from 'react-native-svg';
import type { KajuPreviewProduct } from './data';

export function KajuArtwork({ kind }: { kind: KajuPreviewProduct['artwork'] }) {
  const fill = kind === 'saffron' ? '#F7C34C' : kind === 'rose' ? '#EBA1AE' : '#E7E3D7';
  const top = kind === 'saffron' ? '#F8D984' : kind === 'rose' ? '#F8C4CE' : '#F0EDE5';
  return (
    <Svg width="100%" height="100%" viewBox="0 0 160 160" accessible={false}>
      <Ellipse cx={80} cy={129} rx={55} ry={7} fill="#ECDCC1" opacity={0.35} />
      {kind === 'rolls' ? (
        <G>
          {[42, 76, 110].map((y, i) => (
            <G key={y}>
              <Rect x={32 + i * 4} y={y} width={90} height={23} rx={11.5} fill="#EADAB5" />
              <Ellipse cx={115 + i * 4} cy={y + 11.5} rx={9} ry={11.5} fill="#D5C196" />
              <Ellipse cx={116 + i * 4} cy={y + 11.5} rx={4} ry={6} fill="#7F9C64" />
            </G>
          ))}
        </G>
      ) : (
        <G>
          <Path d="M15 100L42 76L70 100L42 125Z M103 108L126 86L153 109L126 132Z" fill={fill} />
          <Path d="M32 78L81 34L130 78L81 124Z" fill={fill} />
          <Path d="M40 78L81 42L122 78L81 116Z" fill={top} />
          <Path
            d="M45 77L80 47"
            stroke="#FFFFFF"
            strokeOpacity={0.35}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </G>
      )}
    </Svg>
  );
}
