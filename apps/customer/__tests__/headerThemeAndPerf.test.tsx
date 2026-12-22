import { render } from '@testing-library/react-native';
import { DEFAULT_VERTICALS, findVertical } from '../../../packages/home-content/verticals.js';
import { resolveHeaderTheme } from '../src/screens/home/header-theme/headerThemeResolver';
import { HeaderColorBackdrop } from '../src/screens/home/header-theme/HeaderColorBackdrop';
import { sizedImageUri } from '../src/components/media/imageSizes';
import { EMERALD_NIGHT_PALETTE, HOME_TAB_PALETTES, TILE_HEADER_TINTS } from '../src/screens/home/header-theme/homeHeaderPalette';

describe('resolveHeaderTheme', () => {
  it('activates Emerald Night only on Glo Now All when eligible and focused', () => {
    const result = resolveHeaderTheme({
      tile: 'glo-now',
      activeVertical: findVertical(DEFAULT_VERTICALS, 'glo-now'),
      sweets: false,
      udupi: false,
      emeraldNightEligible: true,
      ownsHeader: true,
    });
    expect(result.showEmeraldNight).toBe(true);
    expect(result.color).toBe(EMERALD_NIGHT_PALETTE.header);
    expect(result.isMeatScope).toBe(false);
  });

  it('drops Meat ETA scope and switches to light sage palette on Pooja & Flowers', () => {
    const result = resolveHeaderTheme({
      tile: 'puja',
      tileView: 'puja',
      activeVertical: findVertical(DEFAULT_VERTICALS, 'puja'),
      activeTab: { name: 'Meat', contentKey: 'meat' },
      sweets: false,
      udupi: false,
      emeraldNightEligible: false,
      ownsHeader: true,
    });
    expect(result.isMeatScope).toBe(false);
    expect(result.showEmeraldNight).toBe(false);
    expect(result.color).toBe(TILE_HEADER_TINTS.puja);
    expect(result.isLight).toBe(true);
  });

  it('applies active Puja carousel card tint only on Puja', () => {
    const result = resolveHeaderTheme({
      tile: 'puja',
      tileView: 'puja',
      activeVertical: findVertical(DEFAULT_VERTICALS, 'puja'),
      sweets: false,
      udupi: false,
      emeraldNightEligible: false,
      ownsHeader: true,
      pujaCardColor: '#FFF5E1',
    });
    expect(result.color).toBe('#FFF5E1');
    expect(result.isLight).toBe(true);
  });

  it('keeps Meat ETA scope and burgundy header only on Meat tab', () => {
    const result = resolveHeaderTheme({
      tile: 'meat',
      activeVertical: findVertical(DEFAULT_VERTICALS, 'meat'),
      activeTab: { name: 'Meat & Seafood', contentKey: 'meat' },
      sweets: false,
      udupi: false,
      emeraldNightEligible: false,
      ownsHeader: true,
    });
    expect(result.isMeatScope).toBe(true);
    expect(result.color).toBe(HOME_TAB_PALETTES.meat.header);
  });

  it('clears Meat ETA scope on Pre order and Send tile views', () => {
    const preorder = resolveHeaderTheme({
      tile: 'preorder',
      tileView: 'preorder',
      activeVertical: findVertical(DEFAULT_VERTICALS, 'preorder'),
      activeTab: { name: 'Meat', contentKey: 'meat' },
      sweets: false,
      udupi: false,
      emeraldNightEligible: false,
      ownsHeader: true,
    });
    expect(preorder.isMeatScope).toBe(false);
    expect(preorder.color).toBe(TILE_HEADER_TINTS.preorder);
    expect(preorder.isLight).toBe(true);

    const send = resolveHeaderTheme({
      tile: 'send',
      tileView: 'send',
      activeVertical: findVertical(DEFAULT_VERTICALS, 'send'),
      activeTab: { name: 'Meat', contentKey: 'meat' },
      sweets: false,
      udupi: false,
      emeraldNightEligible: false,
      ownsHeader: true,
    });
    expect(send.isMeatScope).toBe(false);
    expect(send.color).toBe(TILE_HEADER_TINTS.send);
    expect(send.isLight).toBe(true);
  });
});

describe('HeaderColorBackdrop', () => {
  it('renders cleanly and updates color without throwing', async () => {
    const view = await render(<HeaderColorBackdrop color="#C32235" />);
    await view.rerender(<HeaderColorBackdrop color="#EEF6EA" />);
    await view.rerender(<HeaderColorBackdrop color="#E4F2F5" />);
    expect(view.toJSON()).toBeTruthy();
  });
});

describe('sizedImageUri hint support', () => {
  it('picks compact WebP thumbnails when widthDp is supplied for 100%-width images', () => {
    const uri = 'https://cdn.example.com/item-r.webp';
    expect(sizedImageUri(uri, 120, 3)).toBe('https://cdn.example.com/item-r.w400.webp');
    expect(sizedImageUri(uri, 50, 3)).toBe('https://cdn.example.com/item-r.w160.webp');
    expect(sizedImageUri(uri, undefined, 3)).toBe(uri);
  });
});
