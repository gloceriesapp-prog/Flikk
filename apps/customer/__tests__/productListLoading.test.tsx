import { act, renderHook } from '@testing-library/react-native';
import type { ViewToken } from 'react-native';
import type { Product } from '../src/screens/home/products/types';
import { useProductListLoading } from '../src/components/media/useProductListLoading';
import { imageWarmQueue } from '../src/components/media/imageWarmService';
jest.mock('../src/components/media/imageWarmService', () => ({ imageWarmQueue: { setWindow: jest.fn(), release: jest.fn() } }));
const products = Array.from({ length: 12_000 }, (_, i) => ({ id: `${i}`, imageUrl: `https://images.example/${i}.webp` })) as Product[];
const event = (...indices: number[]) => ({ viewableItems: indices.map(index => ({ index, isViewable: true, item: products[index], key: `${index}` } as ViewToken)) });

it('warms a bounded window from a 12,000-product source and requests one page before the end', async () => {
  const more = jest.fn();
  const hook = await renderHook((props: { rows: Product[] }) => useProductListLoading(props.rows, 2, more), { initialProps: { rows: products.slice(0, 30) } });
  await act(() => hook.result.current.onViewableItemsChanged(event(20, 21, 22, 23, 24, 25)));
  expect(more).toHaveBeenCalledTimes(1);
  await act(() => hook.result.current.onViewableItemsChanged(event(22, 23, 24, 25, 26, 27)));
  expect(more).toHaveBeenCalledTimes(1);
  await hook.rerender({ rows: products.slice(0, 60) });
  await act(() => hook.result.current.onViewableItemsChanged(event(50, 51, 52, 53, 54, 55)));
  expect(more).toHaveBeenCalledTimes(2);
  await hook.rerender({ rows: products });
  const windows = jest.mocked(imageWarmQueue.setWindow).mock.calls;
  expect(windows.every(([, urls]) => urls.length <= 16)).toBe(true);
  expect(windows.at(-1)![1]).not.toContain(products[11_999].imageUrl);
});
