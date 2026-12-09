import { act, fireEvent, render } from '@testing-library/react-native';
import { AppState, StyleSheet, type AppStateStatus } from 'react-native';
import * as Reanimated from 'react-native-reanimated';
import { IconBounceLoader, LOADER_BACKGROUND } from '../src/components/loading/IconBounceLoader';
import { ProfileSetupStatus } from '../src/features/customer-onboarding/components/ProfileSetupStatus';

afterEach(() => jest.restoreAllMocks());

it.each([360, 430])('keeps four local icons centred inside a %sdp screen', async width => {
  const view = await render(<IconBounceLoader fullScreen style={{ width }} label="Loading products" />);
  expect(view.getAllByTestId(/^loading-icon-/, { includeHiddenElements: true })).toHaveLength(4);
  const root = view.getByRole('progressbar');
  expect(root.props.accessibilityState).toEqual({ busy: true });
  expect(StyleSheet.flatten(root.props.style)).toMatchObject({ width, backgroundColor: LOADER_BACKGROUND, alignItems: 'center', justifyContent: 'center' });
  const icons = view.getAllByTestId(/^loading-icon-/, { includeHiddenElements: true });
  expect(icons.reduce((total, icon) => total + StyleSheet.flatten(icon.props.style).width, 0)).toBeLessThan(width);
});
it('uses a static row when Reduce Motion is enabled', async () => {
  jest.spyOn(Reanimated, 'useReducedMotion').mockReturnValue(true);
  const repeat = jest.spyOn(Reanimated, 'withRepeat');
  const view = await render(<IconBounceLoader />);
  expect(repeat).not.toHaveBeenCalled();
  for (const icon of view.getAllByTestId(/^loading-icon-/, { includeHiddenElements: true }))
    expect(StyleSheet.flatten(icon.props.style).transform).toEqual([{ translateY: 0 }]);
});
it('stops the animation in the background and releases its listener on unmount', async () => {
  let changed: ((state: AppStateStatus) => void) | undefined;
  const remove = jest.fn();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => { changed = listener; return { remove }; });
  jest.spyOn(Reanimated, 'useReducedMotion').mockReturnValue(false);
  const cancel = jest.spyOn(Reanimated, 'cancelAnimation');
  const view = await render(<IconBounceLoader />);
  await act(() => changed?.('background'));
  expect(cancel).toHaveBeenCalled();
  for (const icon of view.getAllByTestId(/^loading-icon-/, { includeHiddenElements: true }))
    expect(StyleSheet.flatten(icon.props.style).transform).toEqual([{ translateY: 0 }]);
  await view.unmount();
  expect(remove).toHaveBeenCalledTimes(1);
});
it('replaces account loading copy and immediately restores the existing retry UI on failure', async () => {
  const retry = jest.fn(), signOut = jest.fn();
  const view = await render(<ProfileSetupStatus failed={false} onRetry={retry} onSignOut={signOut} />);
  expect(view.getByRole('progressbar')).toBeTruthy();
  expect(view.queryByText('Getting your account ready…')).toBeNull();
  await view.rerender(<ProfileSetupStatus failed onRetry={retry} onSignOut={signOut} />);
  expect(view.queryByRole('progressbar')).toBeNull();
  await fireEvent.press(view.getByRole('button', { name: 'Retry account setup' }));
  await fireEvent.press(view.getByText('Sign out'));
  expect(retry).toHaveBeenCalledTimes(1); expect(signOut).toHaveBeenCalledTimes(1);
});
