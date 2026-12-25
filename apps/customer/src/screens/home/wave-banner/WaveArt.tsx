import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

const RAY_ANGLES = Array.from({ length: 14 }, (_, i) => (i * 360) / 14);

// A gentle wave along the top and bottom edges.
function waveOutline(width: number, height: number) {
  const bumps = Math.max(2, Math.round(width / 46) * 2);
  const step = width / bumps;
  const edge = (i: number) => (i % 2 ? 7 : -7);
  const top = Array.from({ length: bumps }, (_, i) => `Q${(i + 0.5) * step} ${7 + edge(i)} ${(i + 1) * step} 7`).join(' ');
  const bottom = Array.from({ length: bumps }, (_, i) => `Q${width - (i + 0.5) * step} ${height - 7 + edge(i + 1)} ${width - (i + 1) * step} ${height - 7}`).join(' ');
  return `M0 7 ${top} L${width} ${height - 7} ${bottom} Z`;
}

/** The banner's wavy background with soft light rays behind the artwork. */
export function WaveBackground({ width, height, from, to }: { width: number; height: number; from: string; to: string }) {
  const cx = width - 70;
  const cy = height / 2;
  const ray = (angle: number, spread: number) => {
    const at = (degrees: number) => `${cx + Math.cos(degrees * Math.PI / 180) * width} ${cy + Math.sin(degrees * Math.PI / 180) * width}`;
    return `M${cx} ${cy} L${at(angle)} L${at(angle + spread)} Z`;
  };
  const outline = waveOutline(width, height);
  return <Svg width={width} height={height} style={{ position: 'absolute', top: 0, left: 0 }} accessible={false}>
    <Defs><LinearGradient id="wave" x1="0" y1="0" x2="1" y2="0.6"><Stop offset="0" stopColor={from} /><Stop offset="1" stopColor={to} /></LinearGradient></Defs>
    <Path d={outline} fill="url(#wave)" />
    {RAY_ANGLES.map(angle => <Path key={angle} d={clipY(ray(angle, 11), height)} fill="#FFFFFF" opacity={0.045} />)}
  </Svg>;
}

// Rays stay inside the flat part of the banner so the waves stay clean.
function clipY(path: string, height: number) {
  const [start, ...ends] = path.replace(' Z', '').split(' L');
  const [cx, cy] = start!.slice(1).split(' ').map(Number) as [number, number];
  const clipped = ends.map(end => {
    const [x, y] = end.split(' ').map(Number) as [number, number];
    const limit = y < cy ? 14 : height - 14;
    const t = y === cy ? 1 : Math.min(1, (limit - cy) / (y - cy));
    return `${cx + (x - cx) * t} ${cy + (y - cy) * t}`;
  });
  return `${start} L${clipped.join(' L')} Z`;
}

/** A brass lamp with a flame, used when admin has not added a picture. */
export function DiyaArt() {
  return <Svg width={112} height={112} viewBox="0 0 112 112" accessible={false}>
    <Circle cx="56" cy="40" r="34" fill="#FFC531" opacity={0.16} />
    <Circle cx="56" cy="40" r="22" fill="#FFD86B" opacity={0.22} />
    <Path d="M56 12 C68 30 70 40 64 50 C60 57 51 57 47 50 C42 41 48 30 56 12 Z" fill="#FF9F1C" />
    <Path d="M56 28 C62 38 62 45 58 50 C55 53 51 51 50 47 C49 41 52 36 56 28 Z" fill="#FFF1B8" />
    <Rect x="54" y="52" width="4" height="9" rx="2" fill="#4A2A10" />
    <Path d="M14 62 Q56 74 98 62 C94 86 76 94 56 94 C36 94 18 86 14 62 Z" fill="#E9A93A" />
    <Path d="M14 62 Q56 74 98 62 Q56 52 14 62 Z" fill="#F7CE68" />
    <Path d="M24 76 Q56 88 88 76" stroke="#B7741C" strokeWidth="2.5" fill="none" />
    {[34, 45, 56, 67, 78].map(x => <Circle key={x} cx={x} cy={x === 56 ? 87 : x === 45 || x === 67 ? 86 : 83} r="2.2" fill="#FFF1B8" />)}
    <Ellipse cx="56" cy="99" rx="24" ry="5" fill="#C9861F" />
    {[[16, 94, '#FF8A1F'], [96, 94, '#FFC531'], [102, 78, '#FF8A1F'], [10, 80, '#FFC531']].map(([x, y, fill]) => <Circle key={`${x}`} cx={x as number} cy={y as number} r="6" fill={fill as string} stroke="#FFF1B8" strokeWidth="1.5" strokeDasharray="2 2" />)}
  </Svg>;
}
