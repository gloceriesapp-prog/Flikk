import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { APP_FONT } from '../../../../theme/fonts';

interface Props {
  discount: string | number;
  testID?: string;
  accessibilityLabel?: string;
}

const BADGE_COLOR = '#11A770';
// 5 crisp upward notches with 4 softly rounded downward teeth, keeping outer
// left/right edges straight to sharp tips. Small solid band above y=1 avoids
// hairline seams between the native View body and SVG strip.
const SERRATED_EDGE_PATH =
  'M0 0 H100 V12 L90 1 L83 8 Q80 11.5 77 8 L70 1 L63 8 Q60 11.5 57 8 L50 1 L43 8 Q40 11.5 37 8 L30 1 L23 8 Q20 11.5 17 8 L10 1 L0 12 Z';

export function DiscountBadge({ discount, testID, accessibilityLabel }: Props) {
  return (
    <View
      pointerEvents="none"
      accessible={Boolean(accessibilityLabel)}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      style={styles.root}
    >
      <View style={styles.body}>
        <Text style={styles.percent}>{discount}%</Text>
        <Text style={styles.off}>OFF</Text>
      </View>
      <Svg
        width="100%"
        height={4.5}
        viewBox="0 0 100 12"
        preserveAspectRatio="none"
        style={styles.edge}
      >
        <Path d={SERRATED_EDGE_PATH} fill={BADGE_COLOR} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    left: 0,
    top: 0,
    minWidth: 33,
    alignItems: 'stretch',
  },
  body: {
    backgroundColor: BADGE_COLOR,
    paddingHorizontal: 4,
    paddingTop: 6.5,
    paddingBottom: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  percent: {
    fontFamily: APP_FONT.bold,
    fontSize: 11,
    lineHeight: 12.5,
    letterSpacing: -0.2,
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  off: {
    marginTop: 1,
    fontFamily: APP_FONT.medium,
    fontSize: 9.5,
    lineHeight: 10.5,
    letterSpacing: 0.1,
    color: '#FFFFFF',
    includeFontPadding: false,
  },
  edge: {
    marginTop: -0.5,
  },
});
