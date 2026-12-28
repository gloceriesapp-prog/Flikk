import fs from 'node:fs';
import path from 'node:path';

const root = path.join(__dirname, '..');
const OLD_NAME = /(?<![A-Za-z0-9_])Gloceries(?![A-Za-z0-9_])/;

function sources(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sources(full);
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

describe('app name', () => {
  // Comments may still mention the old name; nothing a customer reads may.
  it('never shows the old name', () => {
    const files = [...sources(path.join(root, 'src')), path.join(root, 'app.config.js')];
    const found = files.flatMap((file) => fs.readFileSync(file, 'utf8').split('\n')
      .filter((line) => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(line) && OLD_NAME.test(line))
      .map((line) => `${path.relative(root, file)}: ${line.trim()}`));
    expect(found).toEqual([]);
  });

  it('keeps the old name out of every language', () => {
    for (const locale of ['en', 'kn', 'hi']) {
      const messages = fs.readFileSync(path.join(root, `../../packages/localization/locales/${locale}.json`), 'utf8');
      expect(OLD_NAME.test(messages)).toBe(false);
    }
  });

  it('keeps the old name out of the store listing text', () => {
    const listing = path.join(root, 'store-metadata');
    for (const file of fs.readdirSync(listing, { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.txt'))) {
      expect([file, OLD_NAME.test(fs.readFileSync(path.join(listing, file), 'utf8'))]).toEqual([file, false]);
    }
  });
});
