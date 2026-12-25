import { render } from '@testing-library/react-native';
import { HomeTopPanel } from '../src/screens/home/festive-panel/HomeTopPanel';

const mockOffer = jest.fn();
let mockCopy: Record<string, string> = {};
jest.mock('../src/api/appConfig', () => ({ useAppConfig: () => ({ copy: mockCopy }) }));
jest.mock('../src/features/welcome-offer/useWelcomeOffer', () => ({ useWelcomeOffer: () => mockOffer() }));
jest.mock('../src/screens/home/welcome-gifts/WelcomeGiftsSection', () => ({ WelcomeGiftsSection: () => { const { View } = jest.requireActual('react-native'); return <View testID="gifts" />; } }));
jest.mock('../src/screens/home/festive-panel/FestivePanel', () => ({ FestivePanel: () => { const { View } = jest.requireActual('react-native'); return <View testID="panel" />; } }));

const on = { 'home.festivePanel.enabled': 'true', 'home.festivePanel.title': 'Hello' };

test.each([
  ['gifts left', on, { data: { status: 'active' } }, 'gifts'],
  ['all gifts used', on, { data: { status: 'completed' } }, 'panel'],
  ['offer still loading', on, { isPending: true }, 'gifts'],
  ['panel off', {}, { data: { status: 'completed' } }, 'gifts'],
  ['admin chose always', { ...on, 'home.festivePanel.showWhen': 'always' }, { data: { status: 'active' } }, 'panel'],
])('%s', async (_name, copy, offer, shown) => {
  mockCopy = copy as Record<string, string>;
  mockOffer.mockReturnValue(offer);
  const view = await render(<HomeTopPanel />);
  expect(view.getByTestId(shown)).toBeTruthy();
});
