import { createRequire } from 'node:module';
import { afterEach, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({
  player: { pause: vi.fn(), play: vi.fn(), seekTo: vi.fn(async () => {}), loop: false },
  mode: vi.fn(async () => {}),
}));
vi.mock('expo-audio', () => ({ createAudioPlayer: () => mock.player, setAudioModeAsync: mock.mode }));
// Native Metro asset imports are opaque numeric handles; don't decode audio in Node.
const require = createRequire(import.meta.url);
require.extensions['.wav'] = module => { module.exports = 1; };
afterEach(async () => {
  const audio = await import('../../../apps/partner/src/features/incoming-order-alert/playOrderAlertSound');
  audio.stopOrderAlertSound(); vi.useRealTimers(); vi.clearAllMocks(); vi.resetModules();
});
it('bounds playback to 3.5 seconds, respects mute, and restarts without overlapping players', async () => {
  vi.useFakeTimers();
  const audio = await import('../../../apps/partner/src/features/incoming-order-alert/playOrderAlertSound');
  await audio.playOrderAlertSound();
  expect(mock.mode).toHaveBeenCalledWith(expect.objectContaining({ playsInSilentMode: false }));
  expect(mock.player.play).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(2000);
  await audio.playOrderAlertSound();
  await vi.advanceTimersByTimeAsync(3499);
  expect(mock.player.pause).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(mock.player.pause).toHaveBeenCalledTimes(1);
});
it('cancels setup/play races when opening the panel or leaving the app', async () => {
  const audio = await import('../../../apps/partner/src/features/incoming-order-alert/playOrderAlertSound');
  const pending = audio.playOrderAlertSound();
  audio.stopOrderAlertSound();
  await pending;
  expect(mock.player.play).not.toHaveBeenCalled();
});
