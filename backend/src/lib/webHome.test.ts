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

  it('drops a broken section when reading and keeps the rest in order', () => {
    const layout = defaultWebHome();
    layout.mobile = [{ id: 'x', type: 'category', visible: true }, layout.mobile[2]!, layout.mobile[1]!];
    expect(readWebHome(layout).mobile.map((b) => b.type)).toEqual(['deals', 'categories']);
  });

  it('falls back to the default when nothing is saved', () => {
    expect(readWebHome(null)).toEqual(defaultWebHome());
  });
});
