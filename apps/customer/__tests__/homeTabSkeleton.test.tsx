import { render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { HomeTabSkeleton } from '../src/screens/home/loading/HomeTabSkeleton';

it('shows one accessible content loader with bounded rounded collection placeholders', async () => {
  const view = await render(<HomeTabSkeleton label="Loading fresh products" testID="feed-loader" fill />);
  expect(view.getByRole('progressbar', { name: 'Loading fresh products' }).props.accessibilityState).toEqual({ busy: true });
  expect(StyleSheet.flatten(view.getByTestId('feed-loader').props.style)).toMatchObject({ flex: 1, overflow: 'hidden' });
  expect(StyleSheet.flatten(view.getByTestId('home-loading-collection', { includeHiddenElements: true }).props.style)).toMatchObject({ height: 264, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 });
  expect(view.queryByRole('button')).toBeNull();
});
