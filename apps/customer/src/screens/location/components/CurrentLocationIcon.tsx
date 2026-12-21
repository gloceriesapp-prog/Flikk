import Svg, { Circle, Path } from 'react-native-svg';

export function CurrentLocationIcon() {
  return <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" accessible={false}>
    <Circle cx={12} cy={12} r={7} stroke="#000000" strokeWidth={1.8} />
    <Circle cx={12} cy={12} r={2.5} fill="#000000" />
    <Path d="M12 2v3m0 14v3M2 12h3m14 0h3" stroke="#000000" strokeWidth={1.8} strokeLinecap="round" />
  </Svg>;
}
