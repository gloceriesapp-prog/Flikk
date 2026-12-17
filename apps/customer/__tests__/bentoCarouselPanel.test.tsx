import { fireEvent, render } from '@testing-library/react-native';
import { BentoCarouselPanel } from '../src/screens/home/today-grid/carousel/BentoCarouselPanel';
import type { GridCard } from '../src/screens/home/today-grid/api';
const mockQuery = jest.fn();
jest.mock('@tanstack/react-query', () => ({ useQuery: (options: unknown) => mockQuery(options) }));
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => true }));
jest.mock('../src/store/useLocationStore', () => ({ useLocationStore: (select: (s: unknown) => unknown) => select({ location: { latitude: 13, longitude: 74 } }) }));
jest.mock('../src/store/useAuthStore', () => ({ useAuthStore: (select: (s: unknown) => unknown) => select({ customerId: 'customer' }) }));
jest.mock('../src/components/AppImage', () => ({ AppImage: jest.requireActual('react-native').Image }));
jest.mock('../src/screens/home/today-grid/analytics', () => ({ trackImpression: jest.fn() }));
jest.mock('../src/screens/home/today-grid/carousel/BentoProductRow', () => ({ BentoProductRow: ({ product }: { product: { name: string } }) => {
 const { Text } = jest.requireActual('react-native'); return <Text>{product.name}</Text>;
} }));
const card: GridCard = { id: 'offers-for-you', title: 'Unbeatable Deals', tag: 'Great prices', line: '', accent: '#008080', tagBg: '#008080', tagText: '#FFFFFF', imageUrl: 'https://img/uploaded', imageUrls: [], categories: [], bannerUrl: null, target: { type: 'action', id: 'offers' } };
const props = { card, active: 0, index: 0, width: 320, slot: 'evening', heroId: card.id, onOverlayChange: jest.fn() };
beforeEach(() => mockQuery.mockReset());
it('shows at most four real products and preserves the collection destination', async () => {
 mockQuery.mockReturnValue({ data: { products: [1, 2, 3, 4, 5].map(id => ({ id: String(id), name: `Product ${id}` })) }, isPending: false });
 const onPress = jest.fn(); const view = await render(<BentoCarouselPanel {...props} onPress={onPress} />);
 expect(view.getByText('Product 4')).toBeTruthy(); expect(view.queryByText('Product 5')).toBeNull();
 await fireEvent.press(view.getByTestId('bento-more-offers-for-you')); expect(onPress).toHaveBeenCalledTimes(1);
 expect(mockQuery.mock.calls[0][0].queryKey).toEqual(expect.arrayContaining(['customer', 13, 74, 'evening', card.target]));
});
it('keeps artwork and a working destination after an error without invented products', async () => {
 mockQuery.mockReturnValue({ isPending: false, isError: true });
 const onPress = jest.fn(); const view = await render(<BentoCarouselPanel {...props} onPress={onPress} />);
 expect(view.getByText('Explore Unbeatable Deals')).toBeTruthy();
 expect(view.queryByTestId('bento-row-skeleton')).toBeNull();
 await fireEvent.press(view.getByTestId('bento-more-offers-for-you')); expect(onPress).toHaveBeenCalledTimes(1);
});
it('defers requests for distant panels and shows placeholders while loading', async () => {
 mockQuery.mockReturnValue({ isPending: true, isError: false });
 const view = await render(<BentoCarouselPanel {...props} index={4} onPress={jest.fn()} />);
 expect(mockQuery.mock.calls[0][0].enabled).toBe(false);
 expect(view.getAllByTestId('bento-row-skeleton', { includeHiddenElements: true })).toHaveLength(3);
});
it('uses provided fresh products without requesting the old scheduled collection', async () => {
 mockQuery.mockReturnValue({ data:{products:[{id:'old',name:'Old grocery'}]},isPending:false });
 const content = {products:[{id:'veg',name:'Real vegetable'}] as never[],isLoading:false,isError:false};
 const view = await render(<BentoCarouselPanel {...props} content={content} onPress={jest.fn()} />);
 expect(mockQuery.mock.calls[0][0].enabled).toBe(false);
 expect(view.getByText('Real vegetable')).toBeTruthy(); expect(view.queryByText('Old grocery')).toBeNull();
});
