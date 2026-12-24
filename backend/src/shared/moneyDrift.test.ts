// packages/shared/money/index.js must be exactly the compile of src/index.ts
// (run `pnpm money:build` after editing src).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { expect, it } from 'vitest';

it('packages/shared/money JS and types match their source', () => {
  const dir = join(__dirname, '../../../packages/shared/money');
  const source = join(dir, 'src/index.ts');
  const { outputText } = ts.transpileModule(readFileSync(source, 'utf8'),
    { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, removeComments: false } });
  expect(readFileSync(join(dir, 'index.js'), 'utf8'), 'stale: run pnpm money:build').toBe(outputText);
  let types = '';
  const { options } = ts.parseJsonConfigFileContent(ts.readConfigFile(join(dir, 'tsconfig.json'), ts.sys.readFile).config, ts.sys, dir);
  ts.createProgram([source], options).emit(undefined, (file, text) => { if (file.endsWith('.d.ts')) types = text; }, undefined, true);
  expect(readFileSync(join(dir, 'index.d.ts'), 'utf8'), 'stale: run pnpm money:build').toBe(types);
}, 30_000);
