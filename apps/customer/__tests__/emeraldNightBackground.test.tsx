import { act, render, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo, AppState } from 'react-native';
import { EmeraldNightBackground } from '../src/screens/home/top-header/EmeraldNightBackground';

const mockSetActive = jest.fn();
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual('react-native-reanimated/mock'),
  useFrameCallback: () => ({ setActive: mockSetActive }),
}));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: jest.requireActual('react-native').View }));

afterEach(() => { jest.restoreAllMocks(); mockSetActive.mockClear(); });

it('keeps the complete gradient and clipped static sky with reduced motion', async () => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  const view = await render(<EmeraldNightBackground height={300} />);
  expect(view.getByTestId('emerald-night-gradient', { includeHiddenElements: true }).props.colors).toEqual(['#083F3A', '#176B5B', '#73B5A0', '#DDEEE5', '#FFFFFF', '#FFFFFF']);
  expect(view.getByTestId('emerald-night-sky', { includeHiddenElements: true })).toHaveStyle({ height: 135, overflow: 'hidden' });
  expect(view.getByTestId('emerald-night-background', { includeHiddenElements: true }).props.pointerEvents).toBe('none');
  expect(mockSetActive).not.toHaveBeenCalledWith(true);
});

it('stops shooting-star animation in the background and on unmount', async () => {
  let onState: ((state: string) => void) | undefined;
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    onState = listener as (state: string) => void;
    return { remove: jest.fn() };
  });
  const view = await render(<EmeraldNightBackground height={300} />);
  await act(() => onState?.('active'));
  await waitFor(() => expect(mockSetActive).toHaveBeenLastCalledWith(true));
  await act(() => onState?.('background'));
  expect(mockSetActive).toHaveBeenLastCalledWith(false);
  await view.unmount();
  expect(mockSetActive).toHaveBeenLastCalledWith(false);
});
