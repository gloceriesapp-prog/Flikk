import Svg, { Circle, Ellipse, G, Rect } from 'react-native-svg';
import type { BurfiSample } from './data';

export function BurfiArtwork({ product }: { product: BurfiSample }) {
  return (
    <Svg accessible={false} width="100%" height="100%" viewBox="0 0 140 130">
      <Ellipse cx={70} cy={115} rx={40} ry={6} fill="#D7CEC0" opacity={0.5} />
      {product.shape === 'square' ? (
        <G>
          <Rect x={29} y={42} width={82} height={74} rx={8} fill={product.fill} />
          <Rect x={29} y={42} width={82} height={14} rx={7} fill={product.top} />
          <Circle cx={70} cy={80} r={5.5} fill="#57A57B" />
        </G>
      ) : (
        <G>
          <Circle cx={70} cy={78} r={39} fill={product.fill} />
          <Circle cx={56} cy={63} r={10} fill={product.top} />
          {[
            [45, 51],
            [51, 55],
            [48, 61],
            [90, 68],
            [94, 74],
            [85, 79],
            [79, 87],
            [71, 93],
            [62, 99],
            [54, 102],
          ].map(([cx, cy], i) => (
            <Circle
              key={i}
              cx={cx}
              cy={cy}
              r={2}
              fill={
                product.shape === 'round' && product.id === 'burfi-pista' ? '#AEBE84' : '#D5A52F'
              }
            />
          ))}
        </G>
      )}
    </Svg>
  );
}
