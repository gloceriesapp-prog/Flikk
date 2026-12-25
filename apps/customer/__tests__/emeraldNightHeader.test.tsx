import { renderHook } from '@testing-library/react-native';
import { useEmeraldNightHeader } from '../src/screens/home/header-theme/useEmeraldNightHeader';
import { ALL_HEADER_GRADIENT, EMERALD_NIGHT_GRADIENT, EMERALD_NIGHT_LOCATIONS, EMERALD_NIGHT_PALETTE, paletteForHeaderColor } from '../src/screens/home/header-theme/homeHeaderPalette';

let mockCompleted = 0;
jest.mock('../src/screens/home/header-theme/useDeliveredPurchaseCount', () => ({
  useDeliveredPurchaseCount: () => mockCompleted,
}));

it('retains the welcome header until the third delivered purchase and restores it on account reset', async () => {
  const view = await renderHook<boolean, { all: boolean; focused: boolean }>(({ all, focused }) => useEmeraldNightHeader(all, focused), { initialProps: { all: true, focused: true } });
  for (const count of [0, 1, 2, NaN]) {
    mockCompleted = count;
    await view.rerender({ all: true, focused: true });
    expect(view.result.current).toBe(false);
  }
  mockCompleted = 3;
  await view.rerender({ all: true, focused: true });
  expect(view.result.current).toBe(true);
  await view.rerender({ all: false, focused: true });
  expect(view.result.current).toBe(false);
  await view.rerender({ all: true, focused: false });
  expect(view.result.current).toBe(false);
  mockCompleted = 0;
  await view.rerender({ all: true, focused: true });
  expect(view.result.current).toBe(false);
});

it('keeps the original gift green separate from the returning-shopper palette', () => {
  expect(ALL_HEADER_GRADIENT).toEqual(['#0E3C02', '#0D3802', '#0C3102', '#0B2B02', '#082501']);
  expect(EMERALD_NIGHT_GRADIENT).toEqual(['#083F3A', '#176B5B', '#73B5A0', '#DDEEE5', '#FFFFFF', '#FFFFFF']);
  expect(EMERALD_NIGHT_LOCATIONS).toEqual([0, 0.25, 0.45, 0.65, 0.9, 1]);
  expect(paletteForHeaderColor('#083F3A')).toBe(EMERALD_NIGHT_PALETTE);
  expect(EMERALD_NIGHT_PALETTE.bottom).toBe('#FFFFFF');
});
