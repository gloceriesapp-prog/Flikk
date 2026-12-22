import { spawnSync } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(__dirname, '..');
// Synthetic settings only: tests never load developer dotenv files or use accounts.
const env: NodeJS.ProcessEnv = {
  PATH: process.env.PATH, NODE_ENV: 'production', EXPO_NO_DOTENV: '1', EAS_BUILD: 'true',
  EAS_BUILD_PLATFORM: 'ios', EAS_BUILD_PROFILE: 'demo', CUSTOMER_APP_VARIANT: 'demo',
  CUSTOMER_UPDATE_CHANNEL: 'demo', EXPO_PUBLIC_API_URL: 'https://demo.example.com',
  IOS_GOOGLE_MAPS_API_KEY: `AIza${'a'.repeat(35)}`,
  EXPO_PUBLIC_SENTRY_DSN: 'https://public@example.com/1', SENTRY_ORG: 'test',
  SENTRY_PROJECT: 'test', SENTRY_AUTH_TOKEN: 'synthetic-test-only',
};
const run = (script: string, overrides: Record<string, string | undefined> = {}) => spawnSync(process.execPath, ['-e', script], { cwd: root, env: { ...env, ...overrides }, encoding: 'utf8' });

it('creates a standalone demo with separate identity, runtime and channel', () => {
  const result = run(`
    const assert = require('node:assert/strict');
    const {expo} = require('./app.config.js');
    const {DEMO} = require('./config/app-variant.cjs');
    assert.equal(expo.name, DEMO.name);
    assert.equal(expo.scheme, DEMO.scheme);
    assert.equal(expo.ios.bundleIdentifier, DEMO.bundleIdentifier);
    assert.equal(expo.ios.runtimeVersion, require('./native-runtime.json').ios + '-demo-1');
    assert.equal(expo.updates.requestHeaders['expo-channel-name'], 'demo');
    assert.equal(expo.extra.appVariant, 'demo');
    const {verifyDemo} = require('./scripts/verify-demo.cjs');
    assert.equal(verifyDemo(process.env).apiOrigin, 'https://demo.example.com');
    require('./scripts/verify-release.cjs');
  `);
  expect(result.stderr).toBe('');
  expect(result.status).toBe(0);
});

it('allows the live HTTPS backend requested for this internal demo', () => {
  const result = run("require('./scripts/verify-demo.cjs').verifyDemo(process.env)", { EXPO_PUBLIC_API_URL: 'https://api.gloceries.com' });
  expect(result.stderr).toBe('');
  expect(result.status).toBe(0);
});

it.each(['http://localhost:4000', 'https://127.0.0.1', 'http://192.168.1.10:4000', 'https://user:pass@demo.example.com', ''])('refuses an unsafe demo API: %s', url => {
  expect(run("require('./scripts/verify-demo.cjs').verifyDemo(process.env)", { EXPO_PUBLIC_API_URL: url }).status).not.toBe(0);
});

it.each([
  { CUSTOMER_UPDATE_CHANNEL: 'production' },
  { EAS_BUILD_PROFILE: 'production' },
  { CUSTOMER_DIRECT_IOS_RELEASE: 'true' },
  { EAS_BUILD_PLATFORM: 'android' },
])('rejects a production or unsupported build mixed with demo settings: %j', overrides => {
  expect(run("require('./app.config.js')", overrides).status).not.toBe(0);
});

it('leaves the production app identity and runtime unchanged', () => {
  const result = run(`
    const assert = require('node:assert/strict');
    const {expo} = require('./app.config.js');
    assert.equal(expo.name, 'Gloceries'); assert.equal(expo.scheme, 'gloceries');
    assert.equal(expo.ios.bundleIdentifier, 'com.gloceries.customer');
    assert.equal(expo.ios.runtimeVersion, require('./native-runtime.json').ios);
    assert.equal(expo.extra.appVariant, 'production');
  `, { EAS_BUILD_PROFILE: 'production', CUSTOMER_APP_VARIANT: 'production', CUSTOMER_UPDATE_CHANNEL: 'production', EXPO_PUBLIC_API_URL: 'https://api.gloceries.com' });
  expect(result.stderr).toBe('');
  expect(result.status).toBe(0);
});

it('demo OTA is pinned to its own channel and committed native inputs', () => {
  const { updateArgs, updateEnv } = jest.requireActual('../scripts/demo-update.cjs');
  expect(updateArgs('New demo UI')).toEqual(['update', '--channel', 'demo', '--platform', 'ios', '--environment', 'production', '--message', 'New demo UI']);
  const next = updateEnv({ EXPO_PUBLIC_API_URL: 'http://localhost:4000', EAS_BUILD_PROFILE: 'production', CUSTOMER_UPDATE_CHANNEL: 'production' });
  expect(next).toMatchObject({ CUSTOMER_APP_VARIANT: 'demo', CUSTOMER_UPDATE_CHANNEL: 'demo', EXPO_NO_DOTENV: '1', EXPO_PUBLIC_API_FOLLOW_METRO_HOST: 'false' });
  expect(next.EXPO_PUBLIC_API_URL).toBeUndefined();
  expect(next.EAS_BUILD_PROFILE).toBeUndefined();
  const { isNativeInput } = jest.requireActual('../scripts/ota/native-compatibility.cjs');
  expect(isNativeInput('apps/customer/config/app-variant.cjs')).toBe(true);
});
