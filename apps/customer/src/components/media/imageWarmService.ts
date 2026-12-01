import { Image } from 'expo-image';
import { AppState } from 'react-native';
import { ImageWarmQueue } from './ImageWarmQueue';

export const imageWarmQueue = new ImageWarmQueue(uri => Image.prefetch(uri, 'disk'));
const pauseForState = (state: string | null) => imageWarmQueue.setPaused(state === 'background' || state === 'inactive');
pauseForState(AppState.currentState);
AppState.addEventListener('change', pauseForState);
