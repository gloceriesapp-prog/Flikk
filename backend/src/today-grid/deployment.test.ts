import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
const root = join(__dirname, '../../..');
function runtimeFiles(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap(entry => entry.isDirectory()
    ? runtimeFiles(join(folder, entry.name)) : entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts') ? [join(folder, entry.name)] : []);
}
it('includes every shared runtime package in the backend container build context', () => {
  const docker = readFileSync(join(root, 'backend/Dockerfile'), 'utf8');
  const packages = new Set(runtimeFiles(join(root, 'backend/src')).flatMap(file =>
    [...readFileSync(file, 'utf8').matchAll(/from\s+['"][^'"]*packages\/((?:shared\/)?[^/'"]+)\//g)].map(match => match[1])));
  const missing = [...packages].filter(name => !docker.includes(`COPY packages/${name} packages/${name}`));
  expect(missing).toEqual([]);
  expect(readFileSync(join(root, '.github/workflows/backend-lightsail.yml'), 'utf8')).toContain('packages/today-grid/**');
  expect(readFileSync(join(root, '.github/workflows/backend-lightsail.yml'), 'utf8')).toContain('packages/shared/money/**');
  expect(readFileSync(join(root, '.github/workflows/backend-lightsail.yml'), 'utf8')).toContain('packages/shared/analytics/**');
});
