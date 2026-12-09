import Svg, { Circle, G, Path } from 'react-native-svg';

// Decorative savoury motifs and a soft scalloped edge, drawn locally so
// the section footer stays sharp and never needs an image request.
export function CrunchFooterArt() {
  return (
    <Svg
      testID="crunch-footer-art"
      accessible={false}
      pointerEvents="none"
      width="100%"
      height={66}
      viewBox="0 0 400 66"
      preserveAspectRatio="xMidYMax slice"
    >
      <Path d="M0 40Q50 64 100 45T200 43T300 44T400 40V66H0Z" fill="#FFFFFF" />
      <Path
        d="M0 38Q50 62 100 43T200 41T300 42T400 38"
        fill="none"
        stroke="#CEB17C"
        strokeWidth={1}
      />
      <G fill="none" stroke="#9F7847" strokeWidth={2} strokeLinecap="round" opacity={0.65}>
        <Circle cx={42} cy={28} r={10} />
        <Circle cx={42} cy={28} r={5} />
        <Path d="M85 23Q93 11 101 23M89 28Q96 17 103 28M294 28Q301 15 310 26M299 33Q307 22 314 32" />
        <Circle cx={356} cy={27} r={10} />
        <Circle cx={356} cy={27} r={5} />
      </G>
      <G stroke="#AD6D2B" strokeWidth={3} strokeLinecap="round" opacity={0.7}>
        <Path d="M136 27L140 22M149 35L153 29M248 29L252 34M262 22L266 27M184 22L187 27M213 27L217 22" />
      </G>
      <G fill="#D0A154">
        <Circle cx={69} cy={33} r={2} />
        <Circle cx={118} cy={18} r={2} />
        <Circle cx={281} cy={19} r={2} />
        <Circle cx={331} cy={32} r={2} />
      </G>
      <Path d="M196 35L200 31L204 35L200 39Z" fill="#961D36" />
    </Svg>
  );
}
