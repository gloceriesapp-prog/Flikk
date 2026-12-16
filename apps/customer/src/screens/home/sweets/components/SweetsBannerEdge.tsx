import { useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';

// A cut-paper edge joins the banner to the next white section.
export function SweetsBannerEdge() {
  const { width } = useWindowDimensions();
  const count = Math.max(1, Math.round(width / 22));
  const step = width / count;
  const teeth = Array.from({ length: count }, (_, index) =>
    `L${(index + 0.5) * step} 10L${(index + 1) * step} 0`,
  ).join('');
  return (
    <Svg
      testID="sweets-banner-edge"
      pointerEvents="none"
      accessible={false}
      width="100%"
      height={12}
      viewBox={`0 0 ${width} 12`}
      preserveAspectRatio="none"
      style={{ position: 'absolute', left: 0, right: 0, bottom: -0.5 }}
    >
      <Path d={`M0 0${teeth}V12H0Z`} fill="#FFFFFF" />
    </Svg>
  );
}
