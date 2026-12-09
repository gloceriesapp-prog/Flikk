import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { SweetsCategoryId } from '../sweetsCategories';

// Lightweight temporary artwork. Replace with curated category assets later;
// vector drawing stays sharp at every device density and works offline.
export function SweetIllustration({ kind, size = 64 }: { kind: SweetsCategoryId; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false}>
      {kind === 'kaju' && (
        <G>
          <Path d="M16 49L44 23L74 50L45 76Z" fill="#E6E2D6" />
          <Path d="M22 47L44 27L66 48L44 68Z" fill="#F5F1E6" />
          <Path d="M4 65L25 47L45 65L24 85Z M67 71L84 55L99 72L83 88Z" fill="#E8E2D4" />
        </G>
      )}
      {kind === 'mysore-pak' && (
        <G>
          <Rect x={8} y={29} width={84} height={54} rx={8} fill="#F6B530" />
          <Path d="M50 29V83M8 56H92" stroke="#FFDA74" strokeWidth={3} />
          {[
            [21, 43],
            [32, 48],
            [62, 41],
            [75, 45],
            [83, 38],
            [20, 65],
            [37, 73],
            [62, 69],
            [76, 70],
          ].map(([cx, cy], i) => (
            <Circle key={i} cx={cx} cy={cy} r={i % 2 ? 3 : 4} fill="#D69523" />
          ))}
        </G>
      )}
      {kind === 'laddu' && (
        <G>
          <Circle cx={35} cy={62} r={23} fill="#FA851E" />
          <Circle cx={67} cy={62} r={23} fill="#F58A24" />
          <Circle cx={51} cy={38} r={24} fill="#F48A25" />
          <Circle cx={46} cy={31} r={7} fill="#FFB76B" />
          <Circle cx={29} cy={54} r={6} fill="#FFB76B" />
          <Path
            d="M43 53L39 64M61 40L57 49M71 65L76 54M48 69L46 77"
            stroke="#BF702A"
            strokeWidth={3}
            strokeLinecap="round"
          />
        </G>
      )}
      {kind === 'bengali' && (
        <G>
          <Ellipse cx={50} cy={74} rx={44} ry={15} fill="#FFF" />
          <Ellipse cx={50} cy={71} rx={37} ry={10} fill="#FAD999" />
          <Circle cx={37} cy={59} r={19} fill="#FFF7E3" />
          <Circle cx={65} cy={59} r={19} fill="#FFF6DF" />
          <Circle cx={50} cy={69} r={18} fill="#FFF8E7" />
          <Circle cx={34} cy={55} r={4} fill="#FFFDF6" />
          <Circle cx={63} cy={54} r={4} fill="#FFFDF6" />
        </G>
      )}
      {kind === 'jalebi' && (
        <Path
          d="M82 52C82 30 68 17 49 17C30 17 17 31 17 50C17 69 31 82 49 82C66 82 76 69 76 54C76 40 66 30 52 30C39 30 30 40 30 52C30 64 38 71 49 71C59 71 65 63 65 54C65 46 59 41 52 41C45 41 40 46 40 52C40 58 44 61 49 61C54 61 57 57 57 52"
          fill="none"
          stroke="#F28B00"
          strokeWidth={7}
          strokeLinecap="round"
        />
      )}
      {kind === 'burfi-peda' && (
        <G>
          {[
            [15, 27],
            [54, 27],
            [15, 63],
            [54, 63],
          ].map(([x, y], i) => (
            <G key={i}>
              <Rect x={x} y={y} width={33} height={29} rx={4} fill="#F8ABBF" />
              <Rect x={x} y={y} width={33} height={7} rx={3} fill="#FFD0DC" />
              <Circle cx={x + 17} cy={y + 18} r={3} fill="#5DA36D" />
            </G>
          ))}
        </G>
      )}
    </Svg>
  );
}
