import { fireEvent, render } from '@testing-library/react-native';
import { AreaBestsellersSection } from '../src/screens/home/area-bestsellers/AreaBestsellersSection';

const mockData = { current: undefined as unknown };
jest.mock('../src/screens/home/area-bestsellers/useAreaBestsellers', () => ({ useAreaBestsellers: () => ({ data: mockData.current }) }));
jest.mock('../src/api/deliverySettings', () => ({ useDeliveryEstimateMinutes: () => 20, useCategoryWindows: () => [] }));
jest.mock('../src/components/AppImage', () => ({ AppImage: () => null }));
jest.mock('../src/screens/home/products/HorizontalProductRail', () => ({
  HorizontalProductRail: ({ products }: { products: { name: string }[] }) => { const { Text: T } = jest.requireActual('react-native'); return <T testID="rail">{products.map(p => p.name).join(',')}</T>; },
}));
jest.mock('../src/screens/home/components/SectionTitle', () => ({ SectionTitle: ({ children }: { children: string }) => { const { Text: T } = jest.requireActual('react-native'); return <T>{children}</T>; } }));

const product = (name: string) => ({ id: name, name });
it('shows the title, starts on the first tab and switches products per tab', async () => {
  mockData.current = { title: 'Bestsellers in your area', tabs: [
    { id: 't1', name: 'Top Picks', imageUrl: null, products: [product('Good Day'), product('Curd')] },
    { id: 't2', name: 'Biscuits and Cakes', imageUrl: null, products: [product('Bourbon')] },
  ] };
  const view = await render(<AreaBestsellersSection />);
  expect(view.getByText('Bestsellers in your area')).toBeTruthy();
  expect(view.getByRole('tab', { name: 'Top Picks' }).props.accessibilityState.selected).toBe(true);
  expect(view.getByTestId('rail').props.children).toBe('Good Day,Curd');
  await fireEvent.press(view.getByRole('tab', { name: 'Biscuits and Cakes' }));
  expect(view.getByTestId('rail').props.children).toBe('Bourbon');
  expect(view.getByRole('tab', { name: 'Biscuits and Cakes' }).props.accessibilityState.selected).toBe(true);
});

it('renders nothing when the section is off or no tab has deliverable products', async () => {
  mockData.current = { title: 'Bestsellers in your area', tabs: [] };
  const view = await render(<AreaBestsellersSection />);
  expect(view.queryByTestId('area-bestsellers')).toBeNull();
});
