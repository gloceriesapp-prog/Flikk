import { render } from '@testing-library/react-native';
import { ProductStatusBadge } from '../src/screens/home/products/badges/ProductStatusBadge';
import { productBadge } from '../src/screens/home/products/badges/productBadge';

it.each([
  ['Fresh', 'fresh', 'Fresh'],
  ['Today', 'fresh', 'Today'],
  ['Catch', 'fresh', 'Catch'],
  ['Harvest', 'fresh', 'Harvest'],
  ['Baked', 'fresh', 'Baked'],
  [' CHILLED ', 'chilled', 'Chilled'],
  ['Frozen', 'frozen', 'Frozen'],
  ['best   seller', 'bestseller', 'Bestseller'],
  ['bestseller', 'bestseller', 'Bestseller'],
  ['Today’s Fresh', 'fresh', 'Today'],
  ['Farm Fresh', 'fresh', 'Harvest'],
  ['Fresh Baked', 'fresh', 'Baked'],
  ['Fresh Catch', 'fresh', 'Catch'],
])('uses the explicitly saved catalogue tag %s', (tag, kind, label) => {
  expect(productBadge(tag)).toMatchObject({ kind, label });
});

it.each([undefined, '', ' ', 'Ice cream', 'Salmon', 'Signature', '__proto__', 'constructor'])(
  'omits missing or unsupported tags: %s', tag => expect(productBadge(tag)).toBeUndefined(),
);

it('uses distinct palettes for each badge type', () => {
  const palettes = ['Fresh', 'Chilled', 'Frozen', 'Best Seller'].map(tag => productBadge(tag)!.colors.join(','));
  expect(new Set(palettes).size).toBe(4);
  expect(productBadge('Frozen')!.colors).toEqual(['#8D72DD', '#57409F']);
});

it('renders a readable non-interactive pill and keeps it at the top right on all card sizes', async () => {
  const view = await render(<ProductStatusBadge badge={productBadge('Frozen')!} cardWidth={110} />);
  const pill = view.getByTestId('product-status-badge');
  expect(pill).toHaveStyle({ top: 8, right: 6, maxWidth: 98 });
  expect(pill.props.pointerEvents).toBe('none');
  expect(view.getByLabelText('Frozen')).toBeTruthy();
  expect(view.getByText('Frozen')).toHaveStyle({ color: '#FFFFFF' });
  await view.rerender(<ProductStatusBadge badge={productBadge('Best Seller')!} cardWidth={160} />);
  expect(view.getByTestId('product-status-badge')).toHaveStyle({ top: 8, maxWidth: 148 });
  expect(view.getByText('Bestseller')).toBeTruthy();
});
