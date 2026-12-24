import { useId } from 'react';
import Svg, { Circle, Defs, Ellipse, RadialGradient, Rect, Stop } from 'react-native-svg';

// Ground contact is the ellipse's centre, not the SVG's lower edge. Keeping
// this explicit preserves pin-to-coordinate alignment at every display density.
export const ANDROID_DELIVERY_PIN_TIP = 57 / 64;
export const ANDROID_DELIVERY_PIN_SIZE = 48;

export function AndroidDeliveryPinArtwork({
  size,
  testID = 'delivery-pin-artwork',
}: {
  size: number;
  testID?: string;
}) {
  const shadowId = `delivery-pin-shadow-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return <Svg testID={testID} width={size} height={size} viewBox="0 0 48 64" accessible={false}>
    <Defs>
      <RadialGradient id={shadowId} cx="50%" cy="50%" rx="50%" ry="50%">
        <Stop offset="0" stopColor="#000000" stopOpacity={0.22} />
        <Stop offset="1" stopColor="#000000" stopOpacity={0} />
      </RadialGradient>
    </Defs>
    <Ellipse cx={24} cy={57} rx={11} ry={5} fill={`url(#${shadowId})`} />
    <Ellipse cx={24} cy={57} rx={7.5} ry={2.5} fill="#000000" fillOpacity={0.15} />
    <Rect x={21.5} y={31} width={5} height={26} rx={2.5} fill="#000000" />
    <Circle cx={24} cy={18} r={17} fill="#000000" />
    <Circle cx={24} cy={18} r={5.25} fill="#FFFFFF" />
  </Svg>;
}
