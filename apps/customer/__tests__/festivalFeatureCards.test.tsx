import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { createChristmasCardsSection, withChristmasCards } from '../src/screens/home/content/contracts';
import { FestivalFeatureCards } from '../src/screens/home/festival/components/FestivalFeatureCards';

jest.mock('../src/components/AppImage', () => ({ AppImage: jest.requireActual('react-native').Image }));
jest.mock('../src/screens/home/festival/greeting/useFestivalGreeting', () => ({ useFestivalTabConfig: () => ({ enabled: true, headerColor: '#76090F' }) }));

it('adds one editable three-card row and preserves published edits and visibility', () => {
  const section = createChristmasCardsSection();
  expect(section.items.map(item => item.title)).toEqual(['Christmas Favourites', 'Festive Essentials', 'Gifts & Decor']);
  expect(section.items.every(item => item.backgroundColor === '#FFFFFF')).toBe(true);
  const edited = { ...section, enabled: false, items: [{ ...section.items[0], title: 'My favourites' }] };
  const original = [edited];
  expect(withChristmasCards(withChristmasCards(original))).toEqual(original);
  expect(withChristmasCards(original)[0]).toBe(edited);
});

it('renders three white cards on the matching welcome colour and only opens configured destinations', async () => {
  const section = createChristmasCardsSection();
  section.items[0].imageUrl = 'https://images.gloceries.com/christmas.webp';
  section.items[0].selection.productIds = ['product-1'];
  const onOpen = jest.fn();
  const view = await render(<FestivalFeatureCards section={section} onOpen={onOpen} />);
  expect(StyleSheet.flatten(view.getByTestId('christmas-feature-cards').props.style)).toMatchObject({ backgroundColor: '#760E12', flexDirection: 'row' });
  for (const item of section.items) expect(StyleSheet.flatten(view.getByLabelText(item.title).props.style).backgroundColor).toBe('#FFFFFF');
  await fireEvent.press(view.getByLabelText('Festive Essentials'));
  expect(onOpen).not.toHaveBeenCalled();
  await fireEvent.press(view.getByLabelText('Christmas Favourites'));
  expect(onOpen).toHaveBeenCalledWith(section.items[0]);
});
