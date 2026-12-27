import { render } from '@testing-library/react-native';
import { TallCardRow } from '../src/screens/home/sliding-banners/TallCardRow';

jest.mock('../src/features/language/LocalizedText', () => ({ LocalizedText: jest.requireActual('react-native').Text }));
jest.mock('../src/features/language/translate', () => ({ translateCopy: (text: string) => text, useLanguageRender: () => undefined }));
jest.mock('../src/components/AppImage', () => ({ AppImage: () => null }));
jest.mock('../src/components/AppIcon', () => ({ AppIcon: () => null }));
jest.mock('../src/screens/home/category-cards/useOpenTarget', () => ({ useOpenTarget: () => ({ open: jest.fn(), canOpen: () => true }) }));

const card = { title: 'Fruits', subtitle: '', buttonLabel: '', imageUrl: '', bgImageUrl: '', imageFit: 'corner' as const,
  bgFrom: '#0E3C02', bgTo: '#082501', targetType: 'search' as const, targetId: '', targetParentId: '' };
const row = { id: 'story-cards', enabled: true, order: 0, screen: 'all', placement: 'welcome-gifts', seconds: 0, layout: 'tall' as const, cards: Array.from({ length: 10 }, () => card) };

it('draws a framed row with the admin border colours and no scroll bar', async () => {
  const view = await render(<TallCardRow row={{ ...row, frame: true, frameFrom: '#112233', frameTo: '#445566' }} />);
  const rings = view.getAllByTestId('card-frame');
  expect(rings).toHaveLength(10);
  expect(rings[0]!.props.colors).toHaveLength(2);
  expect(view.queryByTestId('card-row-scrollbar', { includeHiddenElements: true })).toBeNull();
});

it('leaves an ordinary tall row as it was', async () => {
  const view = await render(<TallCardRow row={row} />);
  expect(view.queryByTestId('card-frame')).toBeNull();
  expect(view.getByTestId('card-row-scrollbar', { includeHiddenElements: true })).toBeTruthy();
});

it('draws the spotlight look with the spotlight cards', async () => {
  const view = await render(<TallCardRow row={{ ...row, look: 'spotlight', cards: [card, card] }} />);
  expect(view.getByTestId('spotlight-card-story-cards-0')).toBeTruthy();
  expect(view.queryByTestId('tall-card')).toBeNull();
});
