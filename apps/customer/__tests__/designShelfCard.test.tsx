import { fireEvent, render } from '@testing-library/react-native';
import { DesignShelfCard, designShelfColors } from '../src/screens/home/content/DesignShelfCard';
import { ProductCardView } from '../src/screens/home/products/ProductCardView';
import { ProductCardSurfaceContext } from '../src/screens/home/products/ProductCardLayout';
import { useCartStore } from '../src/store/useCartStore';
import type { HomeContentSection } from '../src/screens/home/content/contracts';
import type { Product } from '../src/screens/home/products/types';

jest.mock('../src/components/AppIcon', () => ({ AppIcon: () => null }));
jest.mock('../src/screens/home/products/image-area/NotchedProductGallery', () => ({ NotchedProductGallery: () => null }));
jest.mock('../src/components/ProductImage', () => ({ useShowProductShadow: () => false }));
jest.mock('../src/components/FlavourPicker/FlavourPickerSheet', () => ({ FlavourPickerSheet: () => null }));

const section = (extra: Partial<HomeContentSection> = {}) => ({ id: 's1', title: 'Fresh picks', subtitle: '', backgroundColor: '', ...extra }) as HomeContentSection;
const product = { id: 'p1', name: 'Onion', weight: '1 kg', price: 40, originalPrice: 50, storeId: 'shop', storeName: 'Shop', categoryLabel: 'Vegetables' } as Product;

it('shows the All pill only when there is more to see', async () => {
  const onSeeAll = jest.fn();
  const view = await render(<DesignShelfCard section={section()} onSeeAll={onSeeAll}>{null}</DesignShelfCard>);
  await fireEvent.press(view.getByRole('button', { name: 'See all Fresh picks' }));
  expect(onSeeAll).toHaveBeenCalledTimes(1);
  await view.rerender(<DesignShelfCard section={section()}>{null}</DesignShelfCard>);
  expect(view.queryByRole('button')).toBeNull();
});

it('keeps white cards visible on a white or empty shelf colour', () => {
  expect(designShelfColors(section()).background).toBe('#FFE8D1');
  expect(designShelfColors(section({ backgroundColor: '#FFFFFF' })).background).toBe('#FFE8D1');
  expect(designShelfColors(section({ backgroundColor: '#E3F2FD', textColor: '#0D47A1' }))).toEqual({ background: '#E3F2FD', title: '#0D47A1' });
});

it('adds from the design card and turns + into the stepper', async () => {
  useCartStore.setState({ items: [] });
  const view = await render(<ProductCardSurfaceContext.Provider value="design"><ProductCardView product={product} isAvailable /></ProductCardSurfaceContext.Provider>);
  expect(view.getByText('−20%')).toBeTruthy();
  expect(view.getByLabelText('₹40, MRP ₹50')).toBeTruthy();
  await fireEvent.press(view.getByRole('button', { name: 'Add Onion to cart' }), { stopPropagation: jest.fn() });
  expect(useCartStore.getState().items).toMatchObject([{ productId: 'p1', quantity: 1 }]);
  expect(view.getByRole('button', { name: 'Increase quantity of Onion' })).toBeTruthy();
});
