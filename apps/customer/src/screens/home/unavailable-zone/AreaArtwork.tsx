import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

export const RANGE_COLORS = { wash: '#FCEFE2', rust: '#BF5530', ink: '#3D1E12', soft: '#8A6152' };

// A map pin standing on a little moon: this far is out of reach for now.
export function AreaArtwork() {
  const { rust, ink } = RANGE_COLORS;
  return (
    <Svg width={120} height={112} viewBox="0 0 120 112" accessible={false}>
      <Path d="M4 112 C10 84 36 70 66 70 C92 70 112 84 120 100 V112 Z" fill="#FFFFFF" stroke={ink} strokeWidth={2} />
      <Ellipse cx="34" cy="96" rx="9" ry="5" fill="#F4DCC6" stroke={ink} strokeWidth={1.5} />
      <Ellipse cx="86" cy="104" rx="12" ry="6" fill="#F4DCC6" stroke={ink} strokeWidth={1.5} />
      <Ellipse cx="96" cy="84" rx="6" ry="3.5" fill="#F4DCC6" stroke={ink} strokeWidth={1.5} />
      <Ellipse cx="62" cy="80" rx="13" ry="3" fill={ink} opacity={0.15} />
      <Path d="M62 12 C47 12 36 23 36 37 C36 55 62 80 62 80 C62 80 88 55 88 37 C88 23 77 12 62 12 Z" fill="#E4635F" stroke={ink} strokeWidth={2.2} />
      <Circle cx="62" cy="37" r="13" fill="#FFFFFF" stroke={ink} strokeWidth={2} />
      <Path d="M62 30 V39" stroke={rust} strokeWidth={4} strokeLinecap="round" />
      <Circle cx="62" cy="45" r="2.3" fill={rust} />
      {[[20, 24, 7], [104, 56, 8], [14, 62, 5], [102, 18, 4]].map(([x, y, r]) => (
        <Path key={`${x}-${y}`} fill={ink} d={`M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z`} />
      ))}
    </Svg>
  );
}

const TOOTH_HEIGHT = 15;

// The header's bottom edge: a zigzag in the header colour with a thin rust line.
export function ZigzagEdge({ width }: { width: number }) {
  const teeth = Math.max(1, Math.round(width / 30));
  const step = width / teeth;
  const zigzag = Array.from({ length: teeth }, (_, i) =>
    `L${(i + 0.5) * step} ${TOOTH_HEIGHT} L${(i + 1) * step} 1`).join(' ');
  return (
    <Svg width={width} height={TOOTH_HEIGHT + 2} accessible={false}>
      <Path d={`M0 0 L0 1 ${zigzag} L${width} 0 Z`} fill={RANGE_COLORS.wash} />
      <Path d={`M0 1 ${zigzag}`} fill="none" stroke={RANGE_COLORS.rust} strokeWidth={1.5} strokeLinejoin="round" />
    </Svg>
  );
}
