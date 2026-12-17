import { render } from '@testing-library/react-native';
import { ProductTagStrip } from '../src/screens/home/products/badges/ProductTagStrip';
import { tagStripStyle } from '../src/screens/home/products/badges/tagStripStyles';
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

it('gives each tag its own strip wording and colours', () => {
  expect(tagStripStyle(productBadge('Catch')!)).toMatchObject({ text: 'Fresh catch', icon: 'wave' });
  expect(tagStripStyle(productBadge('Farm Fresh')!)).toMatchObject({ text: 'Farm fresh', icon: 'leaf' });
  expect(tagStripStyle(productBadge("Today's fresh")!)).toMatchObject({ text: "Today's fresh", icon: 'sun' });
  const inks = ['Catch', 'Harvest', 'Today', 'Baked', 'Chilled', 'Frozen', 'Bestseller'].map(tag => tagStripStyle(productBadge(tag)!).ink);
  expect(new Set(inks).size).toBe(inks.length);
});

it('renders a non-interactive strip with the tag wording and no arrow', async () => {
  const view = await render(<ProductTagStrip badge={productBadge('Catch')!} />);
  const strip = view.getByTestId('product-tag-strip');
  expect(strip.props.pointerEvents).toBe('none');
  expect(view.getByLabelText('Fresh catch')).toBeTruthy();
  expect(view.getByText('Fresh catch')).toHaveStyle({ color: '#0B5E85' });
});
