import { StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { shade } from '../../../../../../packages/home-content/dealGrid.js';

// A soft light from the top, so a flat colour reads as a surface.
export function CardShine({ colour }: { colour: string }) {
  return <LinearGradient pointerEvents="none" colors={[shade(colour, 0.14), colour, shade(colour, -0.12)]} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />;
}
