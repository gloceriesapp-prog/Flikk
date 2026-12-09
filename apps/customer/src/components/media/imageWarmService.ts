import { Image } from 'expo-image';
import { cardImageUri } from './imageSizes';
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { totalMemory } from 'expo-device';
import { ImageWarmQueue } from './ImageWarmQueue';
import { imageLoadingPolicy } from './imageLoadingPolicy';

export const imageWarmQueue = new ImageWarmQueue(uri => Image.prefetch(cardImageUri(uri), 'disk'));
let foreground = AppState.currentState !== 'background' && AppState.currentState !== 'inactive';
let online = true;
let metered = false;
let memoryWarning = false;
const update = () => {
  if (!foreground || !online) imageWarmQueue.setPaused(true);
  imageWarmQueue.setPolicy(imageLoadingPolicy(totalMemory, metered, memoryWarning));
  if (foreground && online) imageWarmQueue.setPaused(false);
};
const pauseForState = (state: string | null) => { foreground = state !== 'background' && state !== 'inactive'; update(); };
pauseForState(AppState.currentState);
AppState.addEventListener('change', pauseForState);
AppState.addEventListener('memoryWarning', () => { memoryWarning = true; update(); });
NetInfo.addEventListener(state => {
  online = state.isConnected !== false && state.isInternetReachable !== false;
  metered = state.type === 'cellular' || !!state.details?.isConnectionExpensive;
  update();
});
