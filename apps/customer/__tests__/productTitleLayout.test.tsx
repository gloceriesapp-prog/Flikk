import { useContext, useEffect } from 'react';
import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { ProductTitleLayout, ProductTitleLayoutContext } from '../src/screens/home/products/ProductTitleLayout';
import type { Product } from '../src/screens/home/products/types';

jest.mock('../src/features/language/content/ContentText', () => ({ useContentText: (_entity: string, _id: string, _field: string, source: string) => source }));
jest.mock('../src/features/language/store', () => ({ useLocale: () => 'en' }));
const products = [{ id: '1', name: 'Milk' }, { id: '2', name: 'Eggs' }] as Product[];
const mounts = jest.fn();
function Slot({ id = 'slot' }: { id?: string }) {
  const layout = useContext(ProductTitleLayoutContext)!;
  useEffect(() => { mounts(); }, []);
  return <Text testID={id}>{layout.lines}</Text>;
}
const measured = (count: number) => ({ nativeEvent: { lines: Array.from({ length: count }, () => ({ text: 'name' })) } });

it('shrinks only after every title fits one line, then retains two for any wrapped title', async () => {
  const view = await render(<ProductTitleLayout products={products} cardWidth={120}><Slot /></ProductTitleLayout>);
  expect(view.getByTestId('slot').props.children).toBe(2);
  await fireEvent(view.getByTestId('product-title-probe-1', { includeHiddenElements: true }), 'textLayout', measured(1));
  expect(view.getByTestId('slot').props.children).toBe(2);
  await fireEvent(view.getByTestId('product-title-probe-2', { includeHiddenElements: true }), 'textLayout', measured(1));
  expect(view.getByTestId('slot').props.children).toBe(1);
  await fireEvent(view.getByTestId('product-title-probe-2', { includeHiddenElements: true }), 'textLayout', measured(2));
  expect(view.getByTestId('slot').props.children).toBe(2);
});
it('remeasures when the section changes or becomes narrower without remounting product children', async () => {
  mounts.mockClear();
  const view = await render(<ProductTitleLayout products={products} cardWidth={120}><Slot /></ProductTitleLayout>);
  for (const product of products) await fireEvent(view.getByTestId(`product-title-probe-${product.id}`, { includeHiddenElements: true }), 'textLayout', measured(1));
  await view.rerender(<ProductTitleLayout products={products} cardWidth={90}><Slot /></ProductTitleLayout>);
  expect(view.getByTestId('slot').props.children).toBe(2);
  for (const product of products) await fireEvent(view.getByTestId(`product-title-probe-${product.id}`, { includeHiddenElements: true }), 'textLayout', measured(1));
  expect(view.getByTestId('slot').props.children).toBe(1);
  await view.rerender(<ProductTitleLayout products={[...products, { id: '3', name: 'Wholegrain bread' } as Product]} cardWidth={90}><Slot /></ProductTitleLayout>);
  expect(view.getByTestId('slot').props.children).toBe(2);
  expect(mounts).toHaveBeenCalledTimes(1);
});
it('keeps unrelated sections independent', async () => {
  const view = await render(<><ProductTitleLayout products={[products[0]]} cardWidth={120}><Slot id="first" /></ProductTitleLayout>
    <ProductTitleLayout products={[products[1]]} cardWidth={120}><Slot id="second" /></ProductTitleLayout></>);
  await fireEvent(view.getByTestId('product-title-probe-1', { includeHiddenElements: true }), 'textLayout', measured(1));
  await fireEvent(view.getByTestId('product-title-probe-2', { includeHiddenElements: true }), 'textLayout', measured(2));
  expect(view.getByTestId('first').props.children).toBe(1);
  expect(view.getByTestId('second').props.children).toBe(2);
});

it('does not rerender memoized cards for title measurements that leave their layout unchanged', async () => {
  const { memo } = require('react') as typeof import('react');
  const renders = jest.fn();
  const Card = memo(function MeasuredCard() {
    const layout = useContext(ProductTitleLayoutContext)!;
    renders(layout.lines);
    return <Text testID="stable-card">{layout.lines}</Text>;
  });
  const view = await render(<ProductTitleLayout products={products} cardWidth={120}><Card /></ProductTitleLayout>);
  expect(renders).toHaveBeenCalledTimes(1);
  await fireEvent(view.getByTestId('product-title-probe-1', { includeHiddenElements: true }), 'textLayout', measured(1));
  expect(renders).toHaveBeenCalledTimes(1);
  await fireEvent(view.getByTestId('product-title-probe-2', { includeHiddenElements: true }), 'textLayout', measured(1));
  expect(view.getByTestId('stable-card').props.children).toBe(1);
  expect(renders).toHaveBeenCalledTimes(2);
});
