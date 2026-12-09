import type { ReactNode } from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BLOCK_BG, BLOCK_BG_BOTTOM, SIDE } from '../layout';
import { BentoPixelEdge } from './BentoPixelEdge';

// The bento block: full width, square edges, a soft vertical fade from the
// Home header colour to its strip colour, so it reads as part of the header.
export function TodayGridBlock({ testID, accessibilityLabel, children }: { testID: string; accessibilityLabel?: string; children: ReactNode }) {
  return (
    <View testID={testID} accessibilityLabel={accessibilityLabel}
      style={{ width: '100%', overflow: 'hidden', backgroundColor: '#FFFFFF' }}>
      <View style={{ padding: SIDE, paddingTop: 0, backgroundColor: BLOCK_BG }}>
        <LinearGradient pointerEvents="none" colors={[BLOCK_BG, BLOCK_BG_BOTTOM]} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        {children}
      </View>
      <BentoPixelEdge color={BLOCK_BG_BOTTOM} />
    </View>
  );
}
