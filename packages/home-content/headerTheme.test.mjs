import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_HEADER_THEME,
  HEADER_THEME_KEYS,
  headerHexWithOpacity,
  readHeaderTheme,
  writeHeaderThemeToCopy,
} from './headerTheme.js';

test('readHeaderTheme falls back safely when unconfigured or invalid', () => {
  assert.deepEqual(readHeaderTheme(null), DEFAULT_HEADER_THEME);
  const parsed = readHeaderTheme({
    [HEADER_THEME_KEYS.enabled]: 'true',
    [HEADER_THEME_KEYS.imageUrl]: 'http://insecure.example/x.png',
    [HEADER_THEME_KEYS.overlayColor]: 'not-a-color',
    [HEADER_THEME_KEYS.overlayOpacity]: '999',
    [HEADER_THEME_KEYS.textMode]: 'neon',
    [HEADER_THEME_KEYS.resizeMode]: 'stretch',
  });
  assert.equal(parsed.enabled, true);
  assert.equal(parsed.imageUrl, null);
  assert.equal(parsed.overlayColor, '#083F3A');
  assert.equal(parsed.overlayOpacity, 85);
  assert.equal(parsed.textMode, 'auto');
  assert.equal(parsed.resizeMode, 'cover');
});

test('writeHeaderThemeToCopy preserves unrelated keys and validates strict values', () => {
  const { copy, theme } = writeHeaderThemeToCopy(
    {
      'home.mostBought.title': 'Popular Items',
      [HEADER_THEME_KEYS.topColor]: '#111111',
    },
    {
      enabled: true,
      imageUrl: 'https://images.gloceries.com/banners/header.webp',
      resizeMode: 'cover',
      overlayColor: '#0b5e85',
      overlayOpacity: 30,
      textMode: 'white',
      topColor: '',
      bottomColor: '#288237',
      statusStripColor: '#0a4a68',
    },
  );

  assert.equal(copy['home.mostBought.title'], 'Popular Items');
  assert.equal(copy[HEADER_THEME_KEYS.topColor], undefined);
  assert.equal(theme.overlayColor, '#0B5E85');
  assert.equal(theme.bottomColor, '#288237');
  assert.equal(theme.statusStripColor, '#0A4A68');
  assert.deepEqual(readHeaderTheme(copy), theme);
});

test('writeHeaderThemeToCopy rejects invalid URLs and colors', () => {
  assert.throws(() => writeHeaderThemeToCopy({}, { enabled: true, imageUrl: 'http://bad.com/a.png' }));
  assert.throws(() => writeHeaderThemeToCopy({}, { enabled: true, topColor: 'green' }));
  assert.throws(() => writeHeaderThemeToCopy({}, { enabled: true, overlayOpacity: 95 }));
  assert.equal(headerHexWithOpacity('#112233', 50), '#11223380');
});
