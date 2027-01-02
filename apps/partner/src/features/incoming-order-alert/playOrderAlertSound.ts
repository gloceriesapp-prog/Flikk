import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

const SOUND_ASSET = require('../../../assets/partner-alert.wav');
export const ORDER_ALERT_DURATION_MS = 3500;
let player: AudioPlayer | null = null;
let stopTimer: ReturnType<typeof setTimeout> | undefined;
let generation = 0;
let configured = false;

export async function primeOrderAlertSound(): Promise<void> {
  if (!configured) {
    await setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false });
    configured = true;
  }
  if (!player) player = createAudioPlayer(SOUND_ASSET);
}

export function stopOrderAlertSound(): void {
  generation++;
  clearTimeout(stopTimer);
  player?.pause();
}

// Respect device volume and mute. Stops also invalidate pending async plays.
export async function playOrderAlertSound(): Promise<void> {
  const ticket = ++generation;
  await primeOrderAlertSound();
  if (ticket !== generation || !player) return;
  await player.seekTo(0);
  if (ticket !== generation) return;
  clearTimeout(stopTimer);
  player.loop = true;
  player.play();
  stopTimer = setTimeout(stopOrderAlertSound, ORDER_ALERT_DURATION_MS);
}
