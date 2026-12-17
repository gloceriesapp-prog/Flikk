import { act, render } from '@testing-library/react-native';
import { HomeStartupSkeleton } from '../src/screens/home/loading/HomeStartupSkeleton';
import { useHomeStartupCover } from '../src/screens/home/loading/homeStartupCover';
import { HOME_DATA_WAIT_MS } from '../src/screens/home/loading/HomeFeedReadiness';

afterEach(() => { jest.useRealTimers(); useHomeStartupCover.setState({ covered: true }); });

it('draws one skeleton for header, tabs and feed, and lifts after the slow-data limit', async () => {
  jest.useFakeTimers();
  const view = await render(<HomeStartupSkeleton />);
  expect(view.getByTestId('home-startup-skeleton')).toBeTruthy();
  expect(view.getByTestId('skeleton-home')).toBeTruthy();
  expect(useHomeStartupCover.getState().covered).toBe(true);
  await act(async () => { jest.advanceTimersByTime(HOME_DATA_WAIT_MS + 2_100); });
  expect(useHomeStartupCover.getState().covered).toBe(false);
});
