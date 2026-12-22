import Svg, { Ellipse, G, Path, Rect } from 'react-native-svg';

const colours = ['#DD9D29', '#BA6524', '#63816A', '#C87820'];
export function CrunchArtwork() {
  return (
    <Svg accessible={false} width="100%" height="100%" viewBox="0 0 170 140">
      <Ellipse cx={85} cy={76} rx={74} ry={57} fill="#FFFFFF" />
      <Ellipse cx={85} cy={78} rx={63} ry={46} fill="#FFFEFC" />
      {Array.from({ length: 43 }, (_, i) => {
        const angle = i * 2.4;
        const radius = 12 + (i % 7) * 5;
        const x = 85 + Math.cos(angle) * radius;
        const y = 77 + Math.sin(angle) * radius * 0.72;
        return (
          <G key={i} transform={`rotate(${i * 37} ${x} ${y})`}>
            <Rect
              x={x}
              y={y}
              width={3.4}
              height={i % 3 ? 7 : 4}
              rx={1.5}
              fill={colours[i % colours.length]}
            />
          </G>
        );
      })}
    </Svg>
  );
}

export function packetPath(width: number, height: number) {
  const points = Array.from({ length: 13 }, (_, i) => `${(i * width) / 12} ${i % 2 ? 10 : 0}`).join(
    'L',
  );
  return `M${points}V${height - 18}Q${width} ${height} ${width - 18} ${height}H18Q0 ${height} 0 ${height - 18}Z`;
}

export function PacketBackground({ width, height }: { width: number; height: number }) {
  return (
    <Svg
      accessible={false}
      pointerEvents="none"
      width={width}
      height={height}
      style={{ position: 'absolute', left: 0, top: 0 }}
    >
      <Path d={packetPath(width, height)} fill="#FAEBCB" />
    </Svg>
  );
}
