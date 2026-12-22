import { act, fireEvent, render, screen } from '@testing-library/react-native';
import App from '../App';

// Boot smoke test: the real App tree (providers + RootNavigator) mounts, the
// saved state restores in parallel with the welcome, then opens browse-first
// onboarding (no login wall on launch). With location denied in tests,
// LocationPermission immediately advances to LocationSearch with Skip.
jest.useFakeTimers();

it('boots to browse-first location onboarding with no saved session', async () => {
  await render(<App />);
  await act(async () => { jest.advanceTimersByTime(6000); });
  expect(screen.getByLabelText('Welcome to Gloceries')).toBeTruthy();
  await fireEvent(screen.getByTestId('startup-welcome-artwork'), 'display');
  await act(async () => { jest.advanceTimersByTime(899); });
  expect(screen.queryByTestId('map-skip-action')).toBeNull();
  await act(async () => { jest.advanceTimersByTime(1); });
  expect(await screen.findByTestId('map-skip-action')).toBeTruthy();
  expect(screen.queryByText('Log in or sign up')).toBeNull();
  expect(screen.queryByLabelText('Welcome to Gloceries')).toBeNull();
});
