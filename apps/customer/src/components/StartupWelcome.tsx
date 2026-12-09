import { translateUI, useLanguageRender } from "../features/language/translate";
import { useContext, useEffect, useLayoutEffect, useState } from 'react';
import { StartupAppearanceContext } from './startupAppearance';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';

// Start the viewing interval only after the bundled image is actually displayed.
// Local state restores in parallel, without a CDN request or fade-in. A short
// brand moment only: RootNavigator keeps this up until session, location and
// cart are restored anyway, and Home's data loads only after it, so every
// extra second here is a second added to every app open.
const WELCOME_MS = 900;
export function StartupWelcome({ onFinished }: { onFinished: () => void }) {
  useLanguageRender();
  const [displayed, setDisplayed] = useState(false);
  useEffect(() => {
    if (!displayed) return;
    const timer = setTimeout(onFinished, WELCOME_MS);
    return () => clearTimeout(timer);
  }, [displayed, onFinished]);
  const setStartupVisible = useContext(StartupAppearanceContext);
  useLayoutEffect(() => {
    setStartupVisible?.(true);
    return () => setStartupVisible?.(false);
  }, [setStartupVisible]);
  return (
    <View style={styles.container} accessibilityLabel={translateUI("ui.c61f65a72bbaa37a", undefined, "Welcome to Gloceries")}>
      <StatusBar style="light" hidden={false} />
      <Image
        testID="startup-welcome-artwork"
        source={require('../../assets/customer-welcome-launch.png')}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        priority="high"
        transition={0}
        onDisplay={() => setDisplayed(true)}
        onError={onFinished}
        accessible={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0055FF' },
});
