// Reuses the bundled IconlyChevronDown artwork from the customer app,
// rotated upward and repeated. No remote asset or font dependency.
import Svg, { G, Path } from 'react-native-svg';

const CHEVRON = 'M4.46967 8.46967C4.76256 8.17678 5.23744 8.17678 5.53033 8.46967L12 14.9393L18.4697 8.46967C18.7626 8.17678 19.2374 8.17678 19.5303 8.46967C19.8232 8.76256 19.8232 9.23744 19.5303 9.53033L12.5303 16.5303C12.3897 16.671 12.1989 16.75 12 16.75C11.8011 16.75 11.6103 16.671 11.4697 16.5303L4.46967 9.53033C4.17678 9.23744 4.17678 8.76256 4.46967 8.46967Z';

export function IconlyDoubleChevronUp({ size = 32, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 32" fill="none">
      <G rotation={180} origin="12, 12"><Path d={CHEVRON} fill={color} /></G>
      <G translateY={8}><G rotation={180} origin="12, 12"><Path d={CHEVRON} fill={color} /></G></G>
    </Svg>
  );
}
