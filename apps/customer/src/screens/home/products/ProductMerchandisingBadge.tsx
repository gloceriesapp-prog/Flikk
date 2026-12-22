import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';

// Same hanging-pennant silhouette as Parivar Top 5, in brand blue.
export function ProductMerchandisingBadge({
  label,
  cardWidth,
}: {
  label: string;
  cardWidth: number;
}) {
  const width = Math.max(62, Math.min(84, cardWidth * 0.72));
  return (
    <View
      pointerEvents="none"
      accessible
      accessibilityLabel={translateCopy(label)}
      style={{ position: 'absolute', top: 0, left: 6, width, height: 33 }}
    >
      <Svg accessible={false} width={width} height={33} viewBox="0 0 85 39">
        <Path d="M0 0H85V30Q85 38 77 36L43 32L8 36Q0 38 0 30Z" fill="#155DFC" />
        <Path d="M78 0H85V7Z" fill="#0F47C9" />
      </Svg>
      <View style={{ position: 'absolute', top: 8, left: 3, right: 3 }}>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          style={{
            fontSize: 9,
            lineHeight: 12,
            fontWeight: '800',
            color: '#FFFFFF',
            textAlign: 'center',
          }}
        >
          {translateCopy(label)}
        </Text>
      </View>
    </View>
  );
}
