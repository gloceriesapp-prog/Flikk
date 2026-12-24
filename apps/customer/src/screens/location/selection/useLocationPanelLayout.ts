import { useEffect, useState } from 'react';
import { Dimensions, Keyboard, Platform, useWindowDimensions, type KeyboardEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { androidLocationPanelLayout, locationPanelLayout } from './locationPanelLayout';

// Keyboard screen position also works when Android has already resized its
// window: use the smaller boundary instead of subtracting keyboard height twice.
export function useLocationPanelLayout() {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [keyboardTop, setKeyboardTop] = useState<number | undefined>(() => Keyboard.metrics()?.screenY);
  useEffect(() => {
    const show = (event: KeyboardEvent) => {
      if (Platform.OS === 'ios') Keyboard.scheduleLayoutAnimation(event);
      setKeyboardTop(event.endCoordinates.height > 0 && event.endCoordinates.screenY < Dimensions.get('screen').height ? event.endCoordinates.screenY : undefined);
    };
    const hide = (event: KeyboardEvent) => {
      if (Platform.OS === 'ios') Keyboard.scheduleLayoutAnimation(event);
      setKeyboardTop(undefined);
    };
    const change = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillChangeFrame' : 'keyboardDidShow', show);
    const dismiss = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', hide);
    return () => { change.remove(); dismiss.remove(); };
  }, []);
  return Platform.OS === 'android'
    ? androidLocationPanelLayout(Dimensions.get('screen').height, height, insets.top, insets.bottom, keyboardTop)
    : locationPanelLayout(height, insets.top, insets.bottom, keyboardTop);
}
