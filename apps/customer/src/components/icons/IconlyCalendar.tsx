import Svg, { G, Line, Path } from 'react-native-svg';

/** Iconly Light Calendar, from the supplied artwork. Decorative beside a label. */
export function IconlyCalendar({ size = 16, color = '#20252D' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessible={false}>
      <G transform="translate(3 2)" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
        <Line x1={0.0926400664} y1={7.40425532} x2={17.9165888} y2={7.40425532} />
        <Line x1={13.4420736} y1={11.3096927} x2={13.4513376} y2={11.3096927} />
        <Line x1={9.00461445} y1={11.3096927} x2={9.01387846} y2={11.3096927} />
        <Line x1={4.55789127} y1={11.3096927} x2={4.56715527} y2={11.3096927} />
        <Line x1={13.4420736} y1={15.1962175} x2={13.4513376} y2={15.1962175} />
        <Line x1={9.00461445} y1={15.1962175} x2={9.01387846} y2={15.1962175} />
        <Line x1={4.55789127} y1={15.1962175} x2={4.56715527} y2={15.1962175} />
        <Line x1={13.0437213} y1={0} x2={13.0437213} y2={3.29078014} />
        <Line x1={4.96550756} y1={0} x2={4.96550756} y2={3.29078014} />
        <Path d="M13.2382655,1.57919622 L4.77096342,1.57919622 C1.83427331,1.57919622 0,3.21513002 0,6.22222222 L0,15.2718676 C0,18.3262411 1.83427331,20 4.77096342,20 L13.2290015,20 C16.1749556,20 18,18.3546099 18,15.3475177 L18,6.22222222 C18.0092289,3.21513002 16.1842196,1.57919622 13.2382655,1.57919622 Z" />
      </G>
    </Svg>
  );
}
