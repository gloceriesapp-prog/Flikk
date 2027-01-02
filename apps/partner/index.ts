import { registerRootComponent } from 'expo';
import { Platform } from 'react-native';

import App from './App';

// Android background ringing needs its task defined before the app registers.
// Keep this require conditional: a static import loads ExpoTaskManager on iOS
// even though iOS never registers or uses the Android ringing task.
if (Platform.OS === 'android') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('./src/features/order-ring/orderRingTask');
}

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
