import { SectionTitle } from './SectionTitle';
import type { ReactNode } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';
import { AppImage } from '../../../components/AppImage';

const SCALLOPS = Array.from({ length: 20 }, (_, index) => index);

export function HomeScallopedPanel({ title, subtitle, backgroundColor, headerImageUrl, children }: {
  title: string;
  subtitle?: string | null;
  backgroundColor: string;
  headerImageUrl?: string;
  headerTextColor?: string;
  children: ReactNode;
}) {
  return (
    <View className="mb-10 bg-white pt-10">
      <View className="relative w-full overflow-hidden pb-4" style={{ backgroundColor }}>
        <View pointerEvents="none" className="absolute -top-[9px] left-0 right-0 z-20 flex-row justify-between">
          {SCALLOPS.map((index) => (
            <View key={index} className="h-[18px] w-[18px] rounded-full bg-white" />
          ))}
        </View>

        <View className="relative justify-center px-4 pb-5 pt-8" style={headerImageUrl ? { minHeight: 112 } : undefined}>
          {headerImageUrl && (
            <View
              pointerEvents="none"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={styles.headerArtwork}
            >
              <AppImage
                source={{ uri: headerImageUrl }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
                contentPosition="right center"
                accessible={false}
              />
              <LinearGradient
                colors={[backgroundColor, backgroundColor, `${backgroundColor}00`]}
                locations={[0, 0.1, 0.65]}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={StyleSheet.absoluteFill}
              />
              <LinearGradient
                colors={[`${backgroundColor}00`, `${backgroundColor}80`, backgroundColor]}
                locations={[0, 0.55, 1]}
                style={styles.artworkBottomFade}
              />
            </View>
          )}
          <View className="-mx-4"><SectionTitle subtitle={subtitle}>{title}</SectionTitle></View>
        </View>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerArtwork: { position: 'absolute', top: 0, right: 0, bottom: 0, width: '60%' },
  artworkBottomFade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 30 },
});
