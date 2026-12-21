import { Circle, Marker } from 'react-native-maps';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { AndroidDeliveryPinArtwork, ANDROID_DELIVERY_PIN_SIZE, ANDROID_DELIVERY_PIN_TIP } from './AndroidDeliveryPinArtwork';
import type { Coordinates } from '../../../location/geocoding';

// User-supplied black vector pin. Anchor the ground ellipse's centre to the
// map coordinate, rather than the outer SVG box's bottom edge.
export const DELIVERY_PIN_SIZE = Platform.OS === 'android' ? ANDROID_DELIVERY_PIN_SIZE : 44;
export const DELIVERY_PIN_TIP = Platform.OS === 'android' ? ANDROID_DELIVERY_PIN_TIP : 17.3667 / 24;

export function DeliveryPinArtwork({ size = DELIVERY_PIN_SIZE, mapMarker = false }: { size?: number; mapMarker?: boolean }) {
  if (Platform.OS === 'android' && mapMarker) return <AndroidDeliveryPinArtwork size={size} />;
  return <Svg testID="delivery-pin-artwork" width={size} height={size} viewBox="0 0 24 24" fill="none" accessible={false}>
    <Path fillRule="evenodd" clipRule="evenodd" d="M9.39993 13.8988C9.47363 14.3064 9.20295 14.6965 8.79534 14.7702C7.32238 15.0366 6.11909 15.4706 5.3058 15.9808C4.46662 16.5072 4.2002 17.0048 4.2002 17.3667C4.2002 17.6136 4.31463 17.9124 4.65446 18.2536C4.99742 18.5978 5.53124 18.942 6.25041 19.2471C7.68588 19.856 9.72035 20.25 12.0043 20.25C14.2888 20.25 16.3209 19.856 17.7538 19.2473C18.4716 18.9423 19.0042 18.5982 19.3462 18.2541C19.6851 17.9133 19.7995 17.6142 19.7995 17.3667C19.7995 17.0052 19.5312 16.505 18.69 15.9769C17.8756 15.4656 16.6727 15.0318 15.2063 14.7706C14.7985 14.6979 14.5268 14.3085 14.5995 13.9007C14.6721 13.4929 15.0616 13.2212 15.4694 13.2938C17.0565 13.5766 18.4595 14.0611 19.4876 14.7065C20.4888 15.3351 21.2995 16.2302 21.2995 17.3667C21.2995 18.1248 20.9359 18.7827 20.41 19.3116C19.8874 19.8374 19.1687 20.2759 18.3403 20.6278C16.6807 21.3329 14.4401 21.75 12.0043 21.75C9.56899 21.75 7.3264 21.3329 5.66463 20.628C4.83518 20.2761 4.11534 19.8377 3.59179 19.3122C3.06511 18.7835 2.7002 18.1254 2.7002 17.3667C2.7002 16.2306 3.50788 15.3379 4.50868 14.7101C5.53537 14.066 6.93792 13.5818 8.52845 13.2942C8.93605 13.2205 9.32622 13.4912 9.39993 13.8988Z" fill="#000000" />
    <Path fillRule="evenodd" clipRule="evenodd" d="M12.0004 3.75C10.4777 3.75 9.24414 4.98382 9.24414 6.50524C9.24414 8.02666 10.4777 9.26048 12.0004 9.26048C13.5219 9.26048 14.7556 8.0268 14.7556 6.50524C14.7556 4.98368 13.5219 3.75 12.0004 3.75ZM7.74414 6.50524C7.74414 4.15511 9.64953 2.25 12.0004 2.25C14.3504 2.25 16.2556 4.15525 16.2556 6.50524C16.2556 8.85523 14.3504 10.7605 12.0004 10.7605C9.64953 10.7605 7.74414 8.85537 7.74414 6.50524Z" fill="#000000" />
    <Path fillRule="evenodd" clipRule="evenodd" d="M11.9989 9.26172C12.4131 9.26176 12.7488 9.59759 12.7488 10.0118L12.748 16.8639C12.748 17.2782 12.4122 17.6139 11.998 17.6139C11.5838 17.6138 11.248 17.278 11.248 16.8638L11.2488 10.0116C11.2488 9.59742 11.5847 9.26167 11.9989 9.26172Z" fill="#000000" />
  </Svg>;
}

// A custom Google marker otherwise snapshots its view continuously. Allow the initial native layout to draw,
// then stop snapshot tracking; coordinate updates still move the marker.
export function LiveLocationHalo({ coordinate, accuracy }: { coordinate: Coordinates; accuracy: number }) {
  const [laidOut, setLaidOut] = useState(false);
  const [tracking, setTracking] = useState(true);
  useEffect(() => {
    if (!laidOut) return;
    const timer = setTimeout(() => setTracking(false), 250);
    return () => clearTimeout(timer);
  }, [laidOut]);
  return (
    <>
      <Circle testID="device-location-accuracy-circle" center={coordinate} radius={accuracy}
        strokeWidth={1} strokeColor="rgba(26,115,232,0.18)" fillColor="rgba(26,115,232,0.12)" zIndex={1} />
      <Marker testID="device-location-dot-marker" coordinate={coordinate}
        anchor={{ x: 0.5, y: 0.5 }} flat zIndex={3} tracksViewChanges={tracking} tappable={false}>
        <View testID="device-location-dot" collapsable={false} onLayout={() => setLaidOut(true)} style={styles.dot} />
      </Marker>
    </>
  );
}

const styles = StyleSheet.create({
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 3, borderColor: '#FFFFFF', backgroundColor: '#1A73E8', elevation: 3, shadowColor: '#000000', shadowOpacity: 0.18, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
});
