/* global __dirname */
const assert = require('node:assert/strict');
const path = require('node:path');
const { withPartnerSingletons } = require('./metro-singletons.cjs');

let calls = 0;
const previous = (_context, moduleName) => { calls += 1; return { type: 'sourceFile', filePath: moduleName }; };
const root = path.resolve(__dirname, '..');
const config = withPartnerSingletons({ resolver: { resolveRequest: previous } }, root, { EXPO_NO_DOTENV: '1' });
const result = config.resolver.resolveRequest({}, 'expo/virtual/env', 'android');
assert.equal(result.filePath, path.join(__dirname, 'metro-process-env.cjs'));
assert.equal(calls, 0, 'dotenv resolver must not run when dotenv is disabled');
assert.equal(require(result.filePath).env, process.env);
config.resolver.resolveRequest({}, 'other-module', 'android');
assert.equal(calls, 1, 'unrelated modules keep their existing resolver');
for (const environment of [{}, { EXPO_NO_DOTENV: '0' }]) {
  const normal = withPartnerSingletons({ resolver: { resolveRequest: previous } }, root, environment);
  assert.equal(normal.resolver.resolveRequest({}, 'expo/virtual/env', 'android').filePath, 'expo/virtual/env');
}
console.log('Metro environment precedence checks passed');
