import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../features/language/translate';

// Shared hanging pennant for Top 5 and the collection product images.
export function SweetSignatureRibbon({
  label,
  gold = false,
  compact = false,
}: {
  label: string;
  gold?: boolean;
  compact?: boolean;
}) {
  const width = compact ? 70 : 85;
  const height = compact ? 32 : 39;
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', right: compact ? 5 : 9, top: -1, width, height, zIndex: 1 }}
    >
      <Svg accessible={false} width={width} height={height} viewBox="0 0 85 39">
        <Path
          d="M0 0H85V30Q85 38 77 36L43 32L8 36Q0 38 0 30Z"
          fill={gold ? '#EAB640' : '#961D36'}
        />
      </Svg>
      <View
        style={{
          position: 'absolute',
          top: compact ? 7 : 9,
          left: 3,
          right: 3,
          alignItems: 'center',
        }}
      >
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{
            fontSize: compact ? 8 : 10,
            fontWeight: '700',
            color: gold ? '#6B192A' : '#FFD34F',
          }}
        >
          {translateCopy(label)}
        </Text>
      </View>
    </View>
  );
}
