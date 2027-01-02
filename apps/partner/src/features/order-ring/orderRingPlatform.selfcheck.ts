import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

// Execute the real entrypoint with unavailable native tasks on iOS/web.
// This reproduces the startup crash without a device or backend connection.
const source = readFileSync(new URL('../../../index.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
});

for (const platform of ['ios', 'web', 'android']) {
  const events: string[] = [];
  const App = () => null;
  runInNewContext(outputText, {
    exports: {},
    require(name: string) {
      if (name === 'react-native') return { Platform: { OS: platform } };
      if (name === './App') return { __esModule: true, default: App };
      if (name === 'expo') return {
        registerRootComponent(component: unknown) {
          assert.equal(component, App);
          events.push('register');
        },
      };
      if (name === './src/features/order-ring/orderRingTask') {
        assert.equal(platform, 'android', 'ExpoTaskManager must not load outside Android');
        events.push('ring-task');
        return {};
      }
      throw new Error(`Unexpected startup dependency: ${name}`);
    },
  });
  assert.deepEqual(events, platform === 'android' ? ['ring-task', 'register'] : ['register']);
}

console.log('orderRingPlatform.selfcheck: iOS/web skip native tasks; Android registers before app startup');
