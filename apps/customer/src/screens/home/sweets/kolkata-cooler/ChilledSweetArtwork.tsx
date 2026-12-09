import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import type { CoolerSample } from './data';

export function ChilledSweetArtwork({ tone }: { tone: CoolerSample['tone'] }) {
  const sweet = tone === 'brown' ? '#632A1B' : tone === 'saffron' ? '#F7E0A4' : '#FFF4DF';
  const shine = tone === 'brown' ? '#AE8878' : '#FFFAEF';
  return (
    <Svg width="100%" height="100%" viewBox="0 0 160 145" accessible={false}>
      <Ellipse cx={80} cy={109} rx={49} ry={14} fill="#F8D594" />
      <G fill={sweet}>
        <Circle cx={61} cy={93} r={19} />
        <Circle cx={94} cy={91} r={20} />
        <Circle cx={79} cy={102} r={19} />
      </G>
      <G fill={shine}>
        <Circle cx={55} cy={86} r={4.5} />
        <Circle cx={88} cy={83} r={4.5} />
        <Circle cx={75} cy={96} r={4} />
      </G>
    </Svg>
  );
}

export function CoolerSnowflake() {
  return (
    <Svg accessible={false} width={24} height={24} viewBox="0 0 24 24">
      <Path
        d="M12 2V22M3.34 7L20.66 17M3.34 17L20.66 7M8.5 4L12 6.5L15.5 4M8.5 20L12 17.5L15.5 20M3.5 11L7.5 10L7 6M17 18L16.5 14L20.5 13M7 18L7.5 14L3.5 13M20.5 11L16.5 10L17 6"
        stroke="#FFFFFF"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
