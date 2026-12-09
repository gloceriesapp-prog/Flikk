import { render } from '@testing-library/react-native';
import { NewForYouSection } from '../src/screens/home/new-for-you/NewForYouSection';
const mockProductSection = jest.fn((_props: unknown) => null);
const mockCollection = jest.fn((_props: unknown) => null);
let mockProducts = Array.from({ length: 12 }, (_, index) => ({ id: `newest-${index}` }));
jest.mock('../src/api/appConfig', () => ({ useCopyText: () => (_key: string, fallback: string) => fallback }));
jest.mock('../src/screens/home/products/ProductSection', () => ({ ProductSection: (props: unknown) => mockProductSection(props) }));
jest.mock('../src/screens/home/components/HomeSectionButton', () => ({ HomeProductCollectionButton: (props: unknown) => mockCollection(props) }));
jest.mock('../src/screens/home/loading/SectionSkeleton', () => ({ SectionSkeleton: () => null }));
jest.mock('../src/screens/home/everyday-essentials/useEverydayEssentials', () => ({ useEverydayEssentials: () => ({ data: mockProducts, isPending: false }) }));
beforeEach(() => { jest.clearAllMocks(); });
it.each([['horizontal', 7], ['grid', 6]] as const)('uses standard %s product cards and preserves newest-first catalogue order', async (layout, count) => {
  await render(<NewForYouSection title="New for you" subtitle="Just arrived" layout={layout} />);
  expect(mockProductSection).toHaveBeenCalledWith(expect.objectContaining({ title: 'New for you', layout, products: mockProducts.slice(0, count) }));
  expect(mockCollection).toHaveBeenCalledWith(expect.objectContaining({ label: 'Explore products', products: mockProducts, preview: mockProducts.slice(0, count) }));
});
it('shows no section or explore action for an empty catalogue', async () => {
  mockProducts = [];
  await render(<NewForYouSection title="New for you" subtitle={null} />);
  expect(mockProductSection).not.toHaveBeenCalled();
  expect(mockCollection).not.toHaveBeenCalled();
});
