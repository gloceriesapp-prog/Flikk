import Svg, { Path } from 'react-native-svg';

const WIDTH = 400;
const HEIGHT = 14;
// One static path: a dense pixel fringe followed by scattered squares.
// Stable geometry avoids shimmer and adds no image requests or animation work.
const EDGE = `M0 0H400V3 ${Array.from({ length: 200 }, (_, index) => {
  const x = WIDTH - (index + 1) * 2;
  const y = 2 + ((index * 17 + 3) % 5);
  return `H${x + 2}V${y}H${x}`;
}).join(' ')}V0Z ` + Array.from({ length: 100 }, (_, index) => {
  const x = index * 4 + ((index * 7) % 3);
  const y = 7 + ((index * 11) % 5);
  return index % 3 === 0 ? '' : `M${x} ${y}h1.5v1.5h-1.5Z`;
}).join(' ');

export function PixelEdge({ color, height = HEIGHT, testID = 'pixel-edge' }: { color: string; height?: number; testID?: string }) {
  return <Svg testID={testID} width="100%" height={height}
    viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none"
    pointerEvents="none" accessible={false}>
    <Path d={EDGE} fill={color} />
  </Svg>;
}
