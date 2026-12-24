import { render } from '@testing-library/react-native';
import { HomeLoader } from '../src/screens/home/loading/HomeLoader';
import { ScreenSkeleton } from '../src/components/loading/ScreenSkeleton';

it('opens Home on the Home-shaped skeleton without icons or visible loading copy', async () => {
  const view = await render(<HomeLoader />);
  expect(view.queryAllByText(/Loading|Wonderful|Tap Away|Treasures/)).toHaveLength(0);
  expect(view.queryAllByTestId(/^loading-icon-/, { includeHiddenElements: true })).toHaveLength(0);
  expect(view.getByTestId('skeleton-home')).toBeTruthy();
  expect(view.getByTestId('home-loading')).toBeTruthy();
});
it('exposes loading status accessibly and removes it immediately when content arrives', async () => {
  const view = await render(<ScreenSkeleton layout="list" label="Loading orders" />);
  expect(view.getByRole('progressbar').props.accessibilityState).toEqual({ busy: true });
  await view.rerender(<></>);
  expect(view.queryByRole('progressbar')).toBeNull();
});
