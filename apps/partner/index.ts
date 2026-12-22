// Defines the background push task before anything else (expo-notifications
// needs it at module scope); it rings for new orders while the app is closed.
import './src/features/order-ring/orderRingTask';
import { registerRootComponent } from 'expo';

import App from './App';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
