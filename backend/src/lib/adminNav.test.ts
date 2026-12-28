import { readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ALL_NAV_ITEMS, findNavItem, itemHrefs } from '../../../apps/admin/src/lib/nav';

const dashboard = fileURLToPath(new URL('../../../apps/admin/src/app/(dashboard)', import.meta.url));

describe('admin sidebar', () => {
  const hrefs = ALL_NAV_ITEMS.flatMap(itemHrefs);
  it('reaches every dashboard page from exactly one entry or tab', () => {
    const pages = readdirSync(dashboard, { withFileTypes: true })
      .filter(entry => entry.isDirectory() && existsSync(`${dashboard}/${entry.name}/page.tsx`))
      .map(entry => `/${entry.name}`);
    expect([...hrefs].sort()).toEqual(pages.sort());
  });
  it('does not mistake one page for another that starts the same', () => {
    expect(findNavItem('/inventory-pack-stock')?.label).toBe('Products');
    expect(findNavItem('/categories/filing')?.label).toBe('Categories');
    expect(findNavItem('/stores/abc')?.label).toBe('Stores');
  });
});
