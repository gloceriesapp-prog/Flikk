import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { UnavailableZoneScreen, liveAreaLine } from '../src/screens/home/unavailable-zone/UnavailableZoneScreen';

const mockNavigate = jest.fn();
const mockUpvote = jest.fn().mockResolvedValue(false);
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => true, useNavigation: () => ({ navigate: mockNavigate }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 24, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../src/screens/home/components/DeliveryModeSwitcher', () => ({ DeliveryModeSwitcher: () => null }));
const mockEnable = jest.fn();
let mockNeed: string | null = null;
jest.mock('../src/screens/home/unavailable-zone/useLiveCoverage', () => ({ useLiveCoverage: () => ({ offer: null, acceptOffer: jest.fn(), need: mockNeed, enable: mockEnable }) }));
jest.mock('../src/hooks/useAreaUpvote', () => ({ useAreaUpvote: () => ({ voted: false, submitting: false, upvote: mockUpvote }) }));
jest.mock('../src/components/BrandFooter', () => ({ SocialLinksRow: () => null }));
jest.mock('../src/api/appConfig', () => {
  const { copyDefault } = jest.requireActual('../../../packages/home-content/copyKeys');
  return { useCopy: (key: string) => copyDefault(key) };
});
jest.mock('../src/store/useLocationStore', () => ({
  useLocationStore: (pick: (s: unknown) => unknown) => pick({ location: { latitude: 12.9, longitude: 77.5, addressLabel: 'Kalasipalya, Bengaluru', city: 'Bengaluru' } }),
}));

describe('unavailable area screen', () => {
  afterEach(() => { mockNeed = null; });

  it('asks to enable location, and keeps a link after "Not now"', async () => {
    mockNeed = 'ask';
    const view = await render(<UnavailableZoneScreen />);
    await fireEvent.press(view.getByText('Not now'));
    expect(view.queryByText('Turn on your location')).toBeNull();
    await fireEvent.press(view.getByText('Turn on location ›'));
    await fireEvent.press(view.getByText('Enable location'));
    expect(mockEnable).toHaveBeenCalledTimes(1);
  });

  it('lists the served places and lets the customer ask or change location', async () => {
    const view = await render(<UnavailableZoneScreen />);
    expect(view.getByText('Coming soon\nto your city')).toBeTruthy();
    expect(view.getByText('Udupi • Manipal • Uchila • Shirva')).toBeTruthy();
    await fireEvent.press(view.getByText('Request Anyday in your city'));
    expect(mockUpvote).toHaveBeenCalledTimes(1);
    await fireEvent.press(view.getByText('Change Location'));
    expect(mockNavigate).toHaveBeenCalledWith('SelectLocation');
  });

  it('accepts commas or bullets from admin', () => {
    expect(liveAreaLine(' Udupi , Manipal•Uchila,, ')).toBe('Udupi • Manipal • Uchila');
    expect(liveAreaLine('')).toBe('');
  });
});
