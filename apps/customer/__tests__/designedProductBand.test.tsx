import { fireEvent, render } from '@testing-library/react-native';
import { useContext } from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import { BandRailContext } from '../src/screens/home/content/design-band/bandRail';
import { DesignedProductBand } from '../src/screens/home/content/DesignedProductBand';
import { createSection } from '../src/screens/home/content/contracts';

jest.mock('../src/api/deliverySettings', () => ({ useDeliveryWindow: () => ({ min: 25, max: 25 }) }));
jest.mock('../src/components/AppImage', () => ({ AppImage: jest.requireActual('react-native').Image }));
jest.mock('../src/screens/home/section-heading/SectionHeadingScope', () => ({
  useSectionHeading: () => ({ settings: { showSeeAll: true }, action: jest.fn() }),
}));
function Rail() {
  return <Animated.ScrollView testID="rail" horizontal onScroll={useContext(BandRailContext)?.onScroll}><Text>Products</Text></Animated.ScrollView>;
}
const section = { ...createSection('products', 'catch', 'Today’s Catch'), style: 'band' as const, backgroundColor: '#CBE6F2', layout: 'grid' as const };

it('shows one footer destination and opens the complete collection', async () => {
  const open = jest.fn();
  const view = await render(<DesignedProductBand section={section} onSeeAll={open}><Text>Products</Text></DesignedProductBand>);
  expect(view.getAllByRole('button')).toHaveLength(1);
  await fireEvent.press(view.getByLabelText('View all Today’s Catch'));
  expect(open).toHaveBeenCalledTimes(1);
  expect(view.getByText('Products')).toBeTruthy();
});
it('omits View All when every product is already visible', async () => {
  const view = await render(<DesignedProductBand section={section}><Text>All products</Text></DesignedProductBand>);
  expect(view.queryByText('View All')).toBeNull();
  expect(view.getByText('All products')).toBeTruthy();
});
it('uses the default illustration for the stable Non Veg section and preserves it after a rename', async () => {
  const renamed = { ...section, id: 'section-7f8b6c4e-dba6-423a-9c86-c0ab76c894b4', title: 'Country favourites' };
  const view = await render(<DesignedProductBand section={renamed}><Text>Products</Text></DesignedProductBand>);
  expect(view.getByTestId('band-header-artwork')).toBeTruthy();
});
it('prefers the Admin image and restores the bundled illustration if that image fails', async () => {
  const custom = { ...section, id: 'section-df2b81ae-8f89-4103-b5a9-19d648b5f416', imageUrl: 'https://images.example.com/my-boat.webp' };
  const view = await render(<DesignedProductBand section={custom}><Text>Products</Text></DesignedProductBand>);
  expect(view.getByTestId('band-header-artwork').props.source).toEqual({ uri: custom.imageUrl });
  await fireEvent(view.getByTestId('band-header-artwork'), 'error');
  expect(view.getByTestId('band-header-artwork').props.source).not.toEqual({ uri: custom.imageUrl });
});
it('renders a themed band without any placeholder image and uses the count destination', async () => {
  const premium = { ...section, id: 'section-7f8b6c4e-dba6-423a-9c86-c0ab76c894b4', bandTheme: 'leafy' as const };
  const open = jest.fn();
  const view = await render(<DesignedProductBand section={premium} productCount={12} onSeeAll={open}><Text>Products</Text></DesignedProductBand>);
  expect(view.getByTestId('designed-band')).toBeTruthy();
  expect(view.queryByTestId('band-header-artwork')).toBeNull();
  expect(view.queryByTestId('premium-band-artwork')).toBeNull();
  await fireEvent.press(view.getByLabelText('View all 12 Today’s Catch'));
  expect(open).toHaveBeenCalledTimes(1);
});
it('shows the delivery time under the title like every band', async () => {
  const view = await render(<DesignedProductBand section={section}><Text>Products</Text></DesignedProductBand>);
  expect(view.getByLabelText('Delivered in 25 mins!')).toBeTruthy();
});

it('keeps long artwork headings in normal flow instead of clipping them to a fixed height',async()=>{
 const longSection={...section,title:'Make it Udupi style',subtitle:'Ghee roast, sukka and fish fry masalas',imageUrl:'https://example.com/spices.png'};
 const view=await render(<DesignedProductBand section={longSection}><Text>Products</Text></DesignedProductBand>);
 const header=StyleSheet.flatten(view.getByTestId('band-header').props.style);
 const heading=StyleSheet.flatten(view.getByTestId('band-heading').props.style);
 expect(header.height).toBeUndefined();expect(header.minHeight).toBeGreaterThan(0);
 expect(heading.position).not.toBe('absolute');expect(heading.paddingBottom).toBeGreaterThan(0);
 expect(view.getByLabelText('Delivered in 25 mins!')).toBeTruthy();
});

it('slides a product row over the title and offers All once the cards cover it', async () => {
  const open = jest.fn();
  const view = await render(<DesignedProductBand section={{ ...section, layout: 'horizontal' as const }} productCount={8} onSeeAll={open}><Rail /></DesignedProductBand>);
  await fireEvent.press(view.getByTestId('band-all-tab', { includeHiddenElements: true }));
  expect(open).not.toHaveBeenCalled();
  await fireEvent.scroll(view.getByTestId('rail'), { nativeEvent: { contentOffset: { x: 400, y: 0 } } });
  await fireEvent.press(view.getByLabelText('View all 8 Today’s Catch'));
  expect(open).toHaveBeenCalledTimes(1);
});
