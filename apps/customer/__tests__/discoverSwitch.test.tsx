import { fireEvent, render } from '@testing-library/react-native';
import { DiscoverSwitchSection } from '../src/screens/home/discover-switch/DiscoverSwitchSection';

const mockNewest = [{ id: 'n', name: 'Fresh arrival', isAvailable: true }];
jest.mock('../src/screens/home/everyday-essentials/useEverydayEssentials', () => ({ useEverydayEssentials: () => ({ data: mockNewest }) }));
jest.mock('../src/screens/home/products/ProductSection', () => {
  const { Text } = require('react-native');
  return { ProductSection: ({ products }: { products: { id: string; name: string }[] }) => products.map(p => <Text key={p.id}>{p.name}</Text>) };
});
jest.mock('../src/screens/home/components/HomeSectionButton', () => ({ HomeProductCollectionButton: () => null }));

const best = [{ id: 'b', name: 'Top seller', isAvailable: true }] as never;

it('shows Popular first and swaps to Arrivals', async () => {
  const view = await render(<DiscoverSwitchSection bestsellers={best} />);
  expect(view.getByRole('tab', { name: 'Popular' })).toBeTruthy();
  expect(view.getByRole('tab', { name: 'Arrivals' })).toBeTruthy();
  expect(view.getByText('Top seller')).toBeTruthy();
  await fireEvent.press(view.getByTestId('discover-tab-new'));
  expect(view.getByText('Fresh arrival')).toBeTruthy();
  expect(view.queryByText('Top seller')).toBeNull();
});

it('offers only the list that has products', async () => {
  const view = await render(<DiscoverSwitchSection bestsellers={[]} />);
  expect(view.queryByTestId('discover-tab-bestsellers')).toBeNull();
  expect(view.getByText('Fresh arrival')).toBeTruthy();
});
