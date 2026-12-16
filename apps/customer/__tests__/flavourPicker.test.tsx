import { fireEvent, render } from '@testing-library/react-native';
import { FlavourPickerSheet } from '../src/components/FlavourPicker/FlavourPickerSheet';
import { ProductCardView } from '../src/screens/home/products/ProductCardView';
import { addToCart } from '../src/store/addToCart';
import type { Product } from '../src/screens/home/products/types';
const mockCartItems: { id: string; productId: string; variantId?: string; quantity: number }[] = [];
jest.mock('../src/components/CartBar/CartBar', () => ({ CartBar: ({ onBeforeNavigate }: { onBeforeNavigate: () => void }) => {
  const { Pressable, Text } = jest.requireActual('react-native');
  return <Pressable accessibilityRole="button" accessibilityLabel="View cart" onPress={onBeforeNavigate}><Text>Cart</Text></Pressable>;
} }));
jest.mock('../src/store/addToCart', () => ({ addToCart: jest.fn() }));
jest.mock('../src/store/useCartStore', () => ({ useCartStore: (selector: (state: unknown) => unknown) => selector({ items: mockCartItems, incrementItem: jest.fn(), decrementItem: jest.fn() }) }));
jest.mock('../src/components/AppImage', () => ({ AppImage: jest.requireActual('react-native').Image }));
jest.mock('../src/components/ProductImageGallery', () => ({ ProductImageGallery: () => null }));
jest.mock('../src/components/AppIcon', () => ({ AppIcon: () => null }));
jest.mock('../src/components/icons/IconlyClose', () => ({ IconlyClose: () => null }));
jest.mock('../src/components/RupeePrice', () => ({ RupeePrice: ({ amount }: { amount: number }) => {
  const { Text } = jest.requireActual('react-native'); return <Text>{`₹${amount}`}</Text>;
} }));
const product = { id: 'milk', name: 'Badam Milk', price: 20, weight: '170 ml', storeId: 'shop', defaultVariantId: 'small',
  options: [{ id: 'mango', name: 'Mango Milk', isAvailable: true, prices: { small: { price: 32, originalPrice: 35 } } },
    { id: 'rose', name: 'Rose Milk', isAvailable: false }] } as Product;
beforeEach(() => { jest.clearAllMocks(); mockCartItems.length = 0; });
it('requires an explicit chicken cut and keeps different cuts as separate cart lines', async () => {
  const chicken = { ...product, name: 'Fresh Chicken', categoryLabel: 'Non Veg', options: undefined, weight: '500 g', cutOptions: undefined };
  const view = await render(<FlavourPickerSheet product={chicken} visible onClose={jest.fn()} isAvailable />);
  const add = () => view.getByRole('button', { name: 'Add Fresh Chicken, 500 g to cart' });
  expect(view.getByRole('radio', { name: 'Medium pieces' }).props.accessibilityState.selected).toBe(false);
  await fireEvent.press(add());
  expect(addToCart).not.toHaveBeenCalled();
  await fireEvent.press(view.getByRole('radio', { name: 'Small pieces' }));
  await fireEvent.press(add());
  expect(addToCart).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'milk::small#small', cutSize: 'small', weight: '500 g', price: 20 }), undefined);
  await fireEvent.press(view.getByRole('radio', { name: 'Large pieces' }));
  await fireEvent.press(add());
  expect(addToCart).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'milk::small#large', cutSize: 'large', price: 20 }), undefined);
  await view.rerender(<FlavourPickerSheet product={chicken} visible={false} onClose={jest.fn()} isAvailable />);
  await view.rerender(<FlavourPickerSheet product={chicken} visible onClose={jest.fn()} isAvailable />);
  await fireEvent.press(add());
  expect(addToCart).toHaveBeenCalledTimes(2);
});
it('routes Add separately from the unchanged product tap', async () => {
  const onAdd = jest.fn(), onPress = jest.fn(), stopPropagation = jest.fn();
  const view = await render(<ProductCardView product={product} onPress={onPress} onAdd={onAdd} estimatedMinutes={29} isAvailable />);
  await fireEvent.press(view.getByRole('button', { name: 'Add Badam Milk to cart' }), { stopPropagation });
  expect(stopPropagation).toHaveBeenCalled(); expect(onAdd).toHaveBeenCalledTimes(1); expect(onPress).not.toHaveBeenCalled();
  await fireEvent.press(view.getByText('Badam Milk')); expect(onPress).toHaveBeenCalledTimes(1);
});
it('opens the picker for cached chicken cards even without the cut-options flag', async () => {
  const onAdd = jest.fn();
  const view = await render(<ProductCardView product={{ ...product, name: 'Broiler Skinless Chicken', options: undefined, categoryLabel: 'Non Veg', cutOptions: undefined }} onAdd={onAdd} isAvailable />);
  await fireEvent.press(view.getByRole('button', { name: 'Add Broiler Skinless Chicken to cart' }), { stopPropagation: jest.fn() });
  expect(onAdd).toHaveBeenCalledTimes(1);
  expect(addToCart).not.toHaveBeenCalled();
});
it('shows required sizes beneath each kg option and keeps their choices independent', async () => {
  const chicken = { ...product, name: 'Fresh Chicken', categoryLabel: 'Non Veg', options: undefined, cutOptions: undefined,
    variants: [{ id: 'half', label: '500 g', price: 100 }, { id: 'whole', label: '1 kg', price: 190 }] };
  const view = await render(<FlavourPickerSheet product={chicken} visible onClose={jest.fn()} isAvailable />);
  expect(view.getAllByText('Small')).toHaveLength(2);
  expect(view.getAllByText('Medium')).toHaveLength(2);
  expect(view.getAllByText('Large')).toHaveLength(2);
  await fireEvent.press(view.getAllByRole('radio', { name: 'Small pieces' })[0]);
  await fireEvent.press(view.getByRole('button', { name: 'Add Fresh Chicken, 500 g to cart' }));
  expect(addToCart).toHaveBeenLastCalledWith(expect.objectContaining({ cutSize: 'small', variantId: 'half', price: 100 }), undefined);
  await fireEvent.press(view.getByRole('button', { name: 'Add Fresh Chicken, 1 kg to cart' }));
  expect(addToCart).toHaveBeenCalledTimes(1);
  await fireEvent.press(view.getAllByRole('radio', { name: 'Large pieces' })[1]);
  await fireEvent.press(view.getByRole('button', { name: 'Add Fresh Chicken, 1 kg to cart' }));
  expect(addToCart).toHaveBeenLastCalledWith(expect.objectContaining({ cutSize: 'large', variantId: 'whole', price: 190 }), undefined);
});
it.each([{ name: 'Fish', categoryLabel: 'Non Veg' }, { name: 'Chicken Masala', categoryLabel: 'Spices & Masala' }, { name: 'Chicken Puppy Food', categoryLabel: 'Dog Food & Treats' }])('does not show chicken cuts for $name', async metadata => {
  const view = await render(<FlavourPickerSheet product={{ ...product, ...metadata, options: undefined }} visible onClose={jest.fn()} isAvailable />);
  expect(view.queryByRole('radio', { name: 'Small pieces' })).toBeNull();
});
it('adds the chosen price/identity, retains the original, and blocks sold-out flavours', async () => {
  const view = await render(<FlavourPickerSheet product={product} visible onClose={jest.fn()} isAvailable />);
  expect(view.getByRole('header', { name: 'Badam Milk' })).toBeTruthy(); expect(view.getByText('₹32')).toBeTruthy();
  await fireEvent.press(view.getByRole('button', { name: 'Add Mango Milk, 170 ml to cart' }));
  expect(addToCart).toHaveBeenCalledWith(expect.objectContaining({ variantId: 'small', optionId: 'mango', price: 32, originalPrice: 35 }), undefined);
  await fireEvent.press(view.getByRole('button', { name: 'Add Rose Milk, 170 ml to cart' })); expect(addToCart).toHaveBeenCalledTimes(1);
  await fireEvent.press(view.getByRole('button', { name: 'Add Badam Milk, 170 ml to cart' }));
  expect(addToCart).toHaveBeenLastCalledWith(expect.objectContaining({ optionId: undefined, price: 20 }), undefined);
});
it('shows the + tile layout without counting flavours as pack sizes', async () => {
  const view = await render(<ProductCardView product={product} onAdd={jest.fn()} onPress={jest.fn()} isAvailable />);
  // Every card is the cart's tile: an icon-only + on the photo, no ADD text.
  expect(view.getByRole('button', { name: 'Add Badam Milk to cart' })).toBeTruthy();
  expect(view.queryByText('ADD')).toBeNull();
  expect(view.queryByText(/\(\d+ options?\)/)).toBeNull();
  expect(view.getByText('170 ml')).toBeTruthy();
});
it('opens pack selection instead of silently adding the default size', async () => {
  const onPress = jest.fn(), onAdd = jest.fn(), stopPropagation = jest.fn();
  const sized = { ...product, options: undefined, variants: [{ id: 'small', label: '170 ml', price: 20 }, { id: 'large', label: '500 ml', price: 50 }] };
  const view = await render(<ProductCardView product={sized} onPress={onPress} onAdd={onAdd} isAvailable />);
  expect(view.getByLabelText('170 ml, 1 more size')).toBeTruthy();
  await fireEvent.press(view.getByRole('button', { name: 'Add Badam Milk to cart' }), { stopPropagation });
  expect(onAdd).toHaveBeenCalledTimes(1);
  expect(onPress).not.toHaveBeenCalled();
  expect(addToCart).not.toHaveBeenCalled();
});
it('keeps single-pack quick add and out-of-stock behavior', async () => {
  const plain = { ...product, options: undefined };
  const view = await render(<ProductCardView product={plain} isAvailable />);
  expect(view.queryByText(/\(\d+ options?\)/)).toBeNull();
  await fireEvent.press(view.getByRole('button', { name: 'Add Badam Milk to cart' }), { stopPropagation: jest.fn() });
  expect(addToCart).toHaveBeenCalledWith(expect.objectContaining({ variantId: 'small', price: 20, weight: '170 ml' }));
  await view.rerender(<ProductCardView product={plain} isAvailable={false} availabilityLabel="Out of stock" />);
  const disabledAdd = view.getByRole('button', { name: 'Add Badam Milk to cart' });
  expect(disabledAdd).toBeDisabled();
  jest.mocked(addToCart).mockClear();
  await fireEvent.press(disabledAdd, { stopPropagation: jest.fn() });
  expect(addToCart).not.toHaveBeenCalled();
  expect(view.getByLabelText('₹20')).toBeTruthy();
  expect(view.getByText('Out of stock')).toBeTruthy();
});

it('counts additional distinct sizes below the weight', async () => {
  const sized = { ...product, options: undefined, sizeOptions: ['170 ml', '500 ml', '500 ML'], imageUrls: ['one', 'two', 'three'] };
  const view = await render(<ProductCardView product={sized} isAvailable />);
  expect(view.getByLabelText('170 ml, 1 more size')).toBeTruthy();
});

it('pluralizes additional sizes and hides the size pill when there is no weight', async () => {
  const sized = { ...product, options: undefined, sizeOptions: ['170 ml', '500 ml', '1 L'] };
  const view = await render(<ProductCardView product={sized} isAvailable />);
  expect(view.getByLabelText('170 ml, 2 more sizes')).toBeTruthy();
  await view.rerender(<ProductCardView product={{ ...sized, weight: '' }} isAvailable />);
  expect(view.queryByLabelText(/more sizes?$/)).toBeNull();
});

it('adds either real pack from the picker when a product has no flavours', async () => {
  const sized = { ...product, options: undefined, variants: [
    { id: 'small', label: '170 ml', price: 20, originalPrice: 25, isAvailable: true },
    { id: 'large', label: '500 ml', price: 50, originalPrice: 60, isAvailable: true },
    { id: 'sold-out', label: '1 L', price: 90, isAvailable: false },
  ] };
  const view = await render(<FlavourPickerSheet product={sized} visible onClose={jest.fn()} isAvailable />);
  expect(view.getByText('Select quantity')).toBeTruthy();
  await fireEvent.press(view.getByRole('button', { name: 'Add Badam Milk, 500 ml to cart' }));
  expect(addToCart).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'milk::large', variantId: 'large', optionId: undefined, weight: '500 ml', price: 50, originalPrice: 60 }), undefined);
  await fireEvent.press(view.getByRole('button', { name: 'Add Badam Milk, 170 ml to cart' }));
  expect(addToCart).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'milk::small', variantId: 'small', price: 20 }), undefined);
  await fireEvent.press(view.getByRole('button', { name: 'Add Badam Milk, 1 L to cart' }));
  expect(addToCart).toHaveBeenCalledTimes(2);
});
it.each([
  { cutOptions: true },
  { variants: [{ id: 'a', label: '170 ml', price: 20 }, { id: 'b', label: '170 ml', price: 25 }] },
  { servingOptions: ['chilled', 'room_temperature'] as Product['servingOptions'] },
  { preorder: { minQty: 3, leadDays: 1 } },
])('opens Add choices for required configuration without opening product details: %j', async configuration => {
  const onAdd = jest.fn(), onPress = jest.fn();
  const view = await render(<ProductCardView product={{ ...product, options: undefined, ...configuration }} onAdd={onAdd} onPress={onPress} isAvailable />);
  await fireEvent.press(view.getByRole('button', { name: 'Add Badam Milk to cart' }), { stopPropagation: jest.fn() });
  expect(onAdd).toHaveBeenCalledTimes(1);
  expect(onPress).not.toHaveBeenCalled();
  expect(addToCart).not.toHaveBeenCalled();
});

it('shows the cart inside the modal as items are added, and closes the picker before opening cart', async () => {
  const onClose = jest.fn();
  const view = await render(<FlavourPickerSheet product={product} visible onClose={onClose} isAvailable />);
  expect(view.queryByRole('button', { name: 'View cart' })).toBeNull();
  await fireEvent.press(view.getByRole('button', { name: 'Add Badam Milk, 170 ml to cart' }));
  mockCartItems.push({ id: 'milk::small', productId: 'milk', variantId: 'small', quantity: 1 });
  await view.rerender(<FlavourPickerSheet product={product} visible onClose={onClose} isAvailable />);
  expect(view.getByText('1')).toBeTruthy();
  expect(view.getByRole('button', { name: 'Add another Badam Milk, 170 ml' })).toBeTruthy();
  expect(view.getByRole('button', { name: 'Remove Badam Milk, 170 ml' })).toBeTruthy();
  await fireEvent.press(view.getByRole('button', { name: 'View cart' }));
  expect(onClose).toHaveBeenCalledTimes(1);
  mockCartItems.length = 0;
  await view.rerender(<FlavourPickerSheet product={product} visible onClose={onClose} isAvailable />);
  expect(view.queryByRole('button', { name: 'View cart' })).toBeNull();
  expect(view.getByRole('button', { name: 'Add Badam Milk, 170 ml to cart' })).toBeTruthy();
});
