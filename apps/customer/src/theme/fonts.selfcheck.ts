// Filesystem verification for the bundled application faces.
// Run with the repository's tsx runner: tsx src/theme/fonts.selfcheck.ts
/// <reference types="node" />
import { existsSync } from 'fs';
import { join } from 'path';

const files = ['Figtree-Regular.ttf', 'Figtree-Medium.ttf', 'Figtree-SemiBold.ttf', 'Figtree-Bold.ttf', 'Figtree-ExtraBold.ttf'];
for (const file of files) {
  if (!existsSync(join(__dirname, '../../assets/fonts', file))) throw new Error(`${file} missing from assets/fonts`);
}
console.log('fonts.selfcheck OK: Figtree Regular, Medium, SemiBold, Bold, ExtraBold');
