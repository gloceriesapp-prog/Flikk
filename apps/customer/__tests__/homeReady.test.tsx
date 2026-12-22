import { renderHook } from '@testing-library/react-native';
import { useHomeReady } from '../src/screens/home/loading/useHomeReady';

it('mounts the feed once coverage is known so its real requests can finish beneath the loading cover', async () => {
  const { result } = await renderHook(() => useHomeReady(true));
  expect(result.current).toBe(true);
});
it('does not mount an unavailable store feed before coverage is ready', async () => {
  const { result } = await renderHook(() => useHomeReady(false));
  expect(result.current).toBe(false);
});
