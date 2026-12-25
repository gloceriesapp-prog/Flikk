import { fireEvent, render } from '@testing-library/react-native';
import { NammaBrandsRow } from '../src/screens/home/namma-brands/NammaBrandsRow';

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: mockNavigate }) }));
const mockBrand = { id: 'b1', name: 'Nandini', imageUrl: 'https://x/n.webp' };
jest.mock('../src/screens/home/namma-brands/useNammaBrands', () => ({
  useNammaBrands: () => [{ brand: mockBrand, photoUrl: mockBrand.imageUrl, logoUrl: null, pill: null }],
}));

it('opens the tapped brand on its own page', async () => {
  const view = await render(<NammaBrandsRow />);
  expect(view.getByText('Namma Brands')).toBeTruthy();
  await fireEvent.press(view.getByTestId('namma-brand-b1'));
  expect(mockNavigate).toHaveBeenCalledWith('BrandProducts', { brand: mockBrand });
});
