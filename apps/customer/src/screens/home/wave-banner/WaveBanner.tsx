import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { WaveBanner as Banner } from '../../../../../../packages/home-content/waveBanner.js';
import { AppImage as Image } from '../../../components/AppImage';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy, useLanguageRender } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';
import { useOpenTarget } from '../category-cards/useOpenTarget';
import { DiyaArt, WaveBackground } from './WaveArt';

// Full-width admin banner: words and a button on the left, artwork on the right.
export function WaveBanner({ banner }: { banner: Banner }) {
  useLanguageRender();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { open, canOpen } = useOpenTarget();
  const target = { targetType: banner.targetType, targetId: banner.targetId, targetParentId: banner.targetParentId, label: banner.title };
  return <View testID="home-wave-banner" style={styles.root}>
    <View style={styles.content} onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}>
      {size.width > 0 && <WaveBackground width={size.width} height={size.height} from={banner.bgFrom} to={banner.bgTo} />}
      <View style={styles.words}>
        <Text accessibilityRole="header" style={styles.title}>{translateCopy(banner.title)}</Text>
        {banner.subtitle ? <Text style={styles.subtitle}>{translateCopy(banner.subtitle)}</Text> : null}
        {banner.buttonLabel && canOpen(target) ? <Pressable accessibilityRole="button" onPress={() => open(target)} style={styles.button}>
          <Text style={styles.buttonText}>{translateCopy(banner.buttonLabel)}  →</Text>
        </Pressable> : null}
      </View>
      {banner.imageUrl ? <Image source={{ uri: banner.imageUrl }} style={styles.image} contentFit="contain" accessible={false} /> : <DiyaArt />}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  root: { backgroundColor: '#FFFFFF', paddingVertical: 8 },
  content: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 18, paddingRight: 12, paddingVertical: 24 },
  words: { flex: 1, gap: 6, alignItems: 'flex-start' },
  title: { fontFamily: APP_FONT.extrabold, fontSize: 21, lineHeight: 26, color: '#FFFFFF' },
  subtitle: { fontFamily: APP_FONT.medium, fontSize: 13, lineHeight: 18, color: 'rgba(255,255,255,0.82)' },
  button: { marginTop: 6, minHeight: 36, justifyContent: 'center', borderRadius: 999, paddingHorizontal: 18, backgroundColor: '#FFC531' },
  buttonText: { fontFamily: APP_FONT.bold, fontSize: 13, lineHeight: 17, color: '#3A1208' },
  image: { width: 112, height: 112 },
});
