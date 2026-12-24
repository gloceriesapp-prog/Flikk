import Svg, { Path, Rect, Circle } from 'react-native-svg';

// Address-card artwork is separate from the map's coordinate-anchored marker.
export function AddressCardPin({ outside = false }: { outside?: boolean }) {
  if (outside) {
    return (
      <Svg testID="address-card-pin-outside" width={36} height={32} viewBox="0 0 36 32" fill="none" accessible={false}>
        <Path d="M4.5 9.5C2.8 11.4 2.4 14.1 3.3 16.5" stroke="#111111" strokeWidth={2.2} strokeLinecap="round" />
        <Path d="M31.5 9.5C33.2 11.4 33.6 14.1 32.7 16.5" stroke="#111111" strokeWidth={2.2} strokeLinecap="round" />
        <Path
          d="M18 3.5C12.2 3.5 7.5 8.15 7.5 13.88C7.5 19.35 12.7 24.75 16.75 28.05C17.48 28.65 18.52 28.65 19.25 28.05C23.3 24.75 28.5 19.35 28.5 13.88C28.5 8.15 23.8 3.5 18 3.5Z"
          fill="#111111"
        />
        <Rect x={16.65} y={8.8} width={2.7} height={7.6} rx={1.35} fill="#FFFFFF" />
        <Circle cx={18} cy={19.6} r={1.5} fill="#FFFFFF" />
      </Svg>
    );
  }
  return (
    <Svg testID="address-card-pin" width={28} height={30} viewBox="0 0 28 30" fill="none" accessible={false}>
      <Path
        d="M14 2.5C8.75 2.5 4.5 6.72 4.5 11.92C4.5 16.92 9.2 21.84 12.88 24.85C13.53 25.38 14.47 25.38 15.12 24.85C18.8 21.84 23.5 16.92 23.5 11.92C23.5 6.72 19.25 2.5 14 2.5Z"
        fill="#111111"
      />
      <Circle cx={14} cy={11.8} r={3.6} fill="#FFFFFF" />
    </Svg>
  );
}
