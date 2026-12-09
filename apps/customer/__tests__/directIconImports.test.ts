import fs from 'node:fs';
import path from 'node:path';
import { transformSync } from '@babel/core';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const plugin = require('../scripts/babel-direct-icons.cjs');

it('preserves icon identity and aliases while excluding the giant root module', () => {
  const result = transformSync('import { Search01Icon, ArrowDown01Icon as Arrow } from "@hugeicons/core-free-icons";', {
    configFile: false, babelrc: false, plugins: [plugin],
  })!.code!;
  expect(result).toContain('import Search01Icon from "@hugeicons/core-free-icons/Search01Icon"');
  expect(result).toContain('import Arrow from "@hugeicons/core-free-icons/ArrowDown01Icon"');
  expect(result).not.toContain('from "@hugeicons/core-free-icons"');
});

it('all Customer icon imports resolve through public per-icon exports with identical artwork', () => {
  const directory = path.resolve(__dirname, '../src');
  const names = new Set<string>();
  const walk = (folder: string) => {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const file = path.join(folder, entry.name);
      if (entry.isDirectory()) walk(file);
      else if (/\.tsx?$/.test(file)) {
        const source = fs.readFileSync(file, 'utf8');
        for (const match of source.matchAll(/import\s*\{([^}]+)\}\s*from\s*['"]@hugeicons\/core-free-icons['"]/g))
          for (const value of match[1].split(',')) if (value.trim()) names.add(value.trim().split(/\s+as\s+/)[0]);
      }
    }
  };
  walk(directory);
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const root = require('@hugeicons/core-free-icons');
  for (const name of names) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const icon = require(`@hugeicons/core-free-icons/${name}`);
    expect(icon.default ?? icon).toEqual(root[name]);
  }
  expect(names.size).toBeGreaterThan(50);
});
