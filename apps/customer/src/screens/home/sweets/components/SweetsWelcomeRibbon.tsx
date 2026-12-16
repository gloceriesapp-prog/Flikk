import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppImage } from '../../../../components/AppImage';
import { AppIcon } from '../../../../components/AppIcon';
import { SWEETS_TAB } from '../../data/categoryTabs';
import Svg, { Path } from 'react-native-svg';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateCopy, useLanguageRender } from '../../../../features/language/translate';

// Scalable inward-cut ribbon. Text determines the height, so accessibility
// font sizes can grow without clipping against a fixed banner height.
export function SweetsWelcomeRibbon({ imageUrl }: { imageUrl?: string } = {}) {
  useLanguageRender();
  const [height, setHeight] = useState(68);
  return (
    <View
      testID="sweets-welcome-ribbon"
      style={styles.ribbon}
      onLayout={(event) => {
        const nextHeight = Math.ceil(event.nativeEvent.layout.height);
        if (nextHeight > 0)
          setHeight((previous) => (previous === nextHeight ? previous : nextHeight));
      }}
    >
      <Svg
        pointerEvents="none"
        accessible={false}
        width="100%"
        height={height}
        viewBox="0 0 1000 160"
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFill}
      >
        <Path
          d="M4 1H996L958 80L996 159H4L42 80Z"
          fill="#FFFFFF"
          stroke="#FFFFFF"
          strokeWidth={1}
        />
      </Svg>
      <View style={styles.content}>
        <View style={styles.image}>
          {imageUrl ? (
            <AppImage
              source={{ uri: imageUrl }}
              resizeMode="contain"
              style={{ width: 36, height: 36 }}
              accessible={false}
            />
          ) : (
            <AppIcon icon={SWEETS_TAB.icon} size={30} color="#A70D49" />
          )}
        </View>
        <View style={styles.copy}>
          <Text className="font-semibold" style={styles.title}>
            {translateCopy('Parivar Sweets, now in minutes')}
          </Text>
          <Text className="font-medium" style={styles.subtitle}>
            {translateCopy('Fresh mithai, made today')}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ribbon: {
    width: '88%',
    maxWidth: 340,
    alignSelf: 'center',
    marginTop: 8,
    marginBottom: 0,
    minHeight: 68,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 24,
    paddingVertical: 10,
    maxWidth: '100%',
  },
  image: {
    width: 42,
    height: 42,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { flexShrink: 1 },
  title: { fontSize: 13, lineHeight: 18, color: '#292B30', textAlign: 'center' },
  subtitle: {
    marginTop: 2,
    fontSize: 11,
    lineHeight: 16,

    color: '#53565E',
    textAlign: 'center',
  },
});
