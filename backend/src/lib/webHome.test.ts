import { describe, expect, it } from 'vitest';
import { defaultWebHome, readWebHome, validateWebHome } from '../../../packages/home-content/webHome.js';

describe('website home layout', () => {
  it('accepts the default layout unchanged', () => {
    expect(validateWebHome(defaultWebHome())).toEqual(readWebHome(defaultWebHome()));
  });

  it('rejects off-site banner links and bad colours', () => {
    const layout = defaultWebHome();
    layout.desktop[0]!.link = '//evil.example';
    expect(() => validateWebHome(layout)).toThrow('Banner link');
    expect(() => validateWebHome({ ...defaultWebHome(), categoryBg: 'red' })).toThrow('Category background');
  });

  it.each(['//evil.example', '/\\evil.example', '/\t/evil.example', '/\n/evil.example', 'https://evil.example'])(
    'refuses the banner link %j',
    (link) => {
      const layout = defaultWebHome();
      layout.desktop[0]!.link = link;
      expect(() => validateWebHome(layout)).toThrow('Banner link');
    },
  );

  it('holds promo cards to the same link and picture rules as the banner', () => {
    const layout = defaultWebHome();
    const promos = layout.desktop.find((b) => b.type === 'promos')!;
    promos.cards![0]!.link = '//evil.example';
    expect(() => validateWebHome(layout)).toThrow('Card link');
    promos.cards![0]!.link = '/shop';
    promos.cards![0]!.imageUrl = 'javascript:alert(1)';
    expect(() => validateWebHome(layout)).toThrow('Card picture');
  });

  it('drops a broken section when reading and keeps the rest in order', () => {
    const layout = defaultWebHome();
    const pick = (type: string) => layout.mobile.find((b) => b.type === type)!;
    layout.mobile = [{ id: 'x', type: 'category', visible: true }, pick('deals'), pick('categories')];
    expect(readWebHome(layout).mobile.map((b) => b.type)).toEqual(['deals', 'categories']);
  });

  it('falls back to the default when nothing is saved', () => {
    expect(readWebHome(null)).toEqual(defaultWebHome());
  });
});
