import { render } from '@testing-library/react-native';
import { WelcomeGiftsSection } from '../src/screens/home/welcome-gifts/WelcomeGiftsSection';
import { readWelcomeGifts, welcomeGiftsProblem } from '../../../packages/home-content/welcomeGifts.js';
import { GIFT_WINDOW_MS, welcomeGiftProgress } from '../src/screens/home/welcome-gifts/welcomeGiftProgress';

jest.mock('../src/api/appConfig', () => ({ useAppConfig: () => ({ copy: {} }) }));
let mockProgress = { states: ['available', 'locked', 'locked'], completed: 0 };
jest.mock('../src/screens/home/welcome-gifts/useWelcomeGiftProgress', () => ({ useWelcomeGiftProgress: () => mockProgress }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: jest.requireActual('react-native').View }));
const now = Date.parse('2026-12-18T10:00:00Z');
afterEach(() => { mockProgress = { states: ['available', 'locked', 'locked'], completed: 0 }; });

it('starts with the specified first gift and keeps later details locked', async () => {
  const view = await render(<WelcomeGiftsSection />);
  expect(view.getByText('Code: OORU1')).toBeTruthy();
  expect(view.getByText('Available now')).toBeTruthy();
  expect(view.getByTestId('welcome-gift-2').props.accessibilityLabel).toContain('2nd Order');
  expect(view.getByTestId('welcome-gift-3').props.accessibilityLabel).toContain('3rd Order');
  expect(view.getByTestId('welcome-gift-1')).toBeTruthy();
  expect(view.queryByTestId('today-grid-carousel')).toBeNull();
});
it('does not guess eligibility while history is unavailable', () => {
  expect(welcomeGiftProgress(undefined, now)).toEqual(['checking', 'locked', 'locked']);
  expect(welcomeGiftProgress([], now)).toEqual(['available', 'locked', 'locked']);
});
it('unlocks the next milestone after delivery and expires it at exactly seven days', () => {
  expect(welcomeGiftProgress([new Date(now - 1000).toISOString()], now)).toEqual(['completed', 'available', 'locked']);
  expect(welcomeGiftProgress([new Date(now - GIFT_WINDOW_MS).toISOString()], now)).toEqual(['completed', 'expired', 'locked']);
});
it('uses the latest completed purchase to open the third milestone', () => {
  expect(welcomeGiftProgress([new Date(now - 1000).toISOString(), new Date(now - GIFT_WINDOW_MS * 2).toISOString()], now)).toEqual(['completed', 'completed', 'available']);
});
it('ends the first-three-order campaign after three delivered purchases', async () => {
  mockProgress = { states: ['completed', 'completed', 'completed'], completed: 3 };
  const view = await render(<WelcomeGiftsSection />);
  expect(view.queryByTestId('welcome-gifts')).toBeNull();
});

it('requires a valid fixed discount and minimum before publishing the Fresh Catch reward', () => {
  const prefix = 'home.welcomeGifts.';
  expect(readWelcomeGifts().gifts[1]!.configured).toBe(false);
  expect(welcomeGiftsProblem({ [prefix + 'gift2Amount']: '50' })).toBeTruthy();
  expect(welcomeGiftsProblem({ [prefix + 'gift2Amount']: '500', [prefix + 'gift2Minimum']: '100' })).toBeTruthy();
  const copy = { [prefix + 'gift2Amount']: '50', [prefix + 'gift2Minimum']: '400', [prefix + 'gift3Item']: '6 eggs' };
  expect(welcomeGiftsProblem(copy)).toBeNull();
  expect(readWelcomeGifts(copy).gifts[1]).toMatchObject({ title: '₹50 OFF', minimum: 400, configured: true });
  expect(readWelcomeGifts(copy).gifts[2]!.detail).toBe('6 eggs');
});
