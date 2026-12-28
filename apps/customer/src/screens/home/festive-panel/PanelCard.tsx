import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppImage as Image } from '../../../components/AppImage';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';

interface Props {
  testID: string;
  title: string;
  imageUrl: string;
  colour?: string;
  height: number;
  /** Shown when there is no picture. */
  fallback?: ReactNode;
  onPress: () => void;
}

// A small wide card on the panel's colour: title top left, picture bottom right.
export function PanelCard({ testID, title, imageUrl, colour, height, fallback, onPress }: Props) {
  const width = Math.round(height * 1.3);
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={{ width, height }}>
      {({ pressed }) => (
        <View style={[styles.card, colour ? { backgroundColor: colour } : null, pressed && styles.pressed]}>
          {colour ? null : <LinearGradient colors={['rgba(255,255,255,0.2)', 'rgba(255,255,255,0.08)']} style={StyleSheet.absoluteFill} />}
          <View style={styles.art}>
            {imageUrl ? <Image source={{ uri: imageUrl }} contentFit="contain" contentPosition="bottom right" style={styles.fill} accessible={false} hintWidthDp={width} /> : fallback}
          </View>
          <Text numberOfLines={2} maxFontSizeMultiplier={1.15} style={styles.title}>{translateCopy(title)}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { transform: [{ scale: 0.96 }] },
  card: { flex: 1, borderRadius: 13, borderWidth: 1, borderColor: 'rgba(255,255,255,0.26)', overflow: 'hidden' },
  art: { position: 'absolute', right: 3, bottom: 2, width: '72%', height: '62%', alignItems: 'flex-end', justifyContent: 'flex-end' },
  fill: { width: '100%', height: '100%' },
  title: { paddingHorizontal: 8, paddingTop: 7, fontFamily: APP_FONT.semibold, fontSize: 13, lineHeight: 15.5, color: '#FFFFFF' },
});
