const mockStore = new Map<string, string>();
const mockSecure = { getItemAsync: jest.fn(async (key: string) => mockStore.get(key) ?? null), setItemAsync: jest.fn(async (key: string, value: string) => { mockStore.set(key, value); }) };
const mockPlatform = { OS: 'ios' };
const mockAndroidId = jest.fn(() => 'DD96DEC43FB81C97');
let mockCount = 0;
jest.mock('expo-secure-store', () => mockSecure);
jest.mock('react-native', () => ({ Platform: mockPlatform }));
jest.mock('expo-modules-core', () => ({ uuid: { v4: () => `3f2504e0-4f89-41d3-9a0c-0305e82c330${++mockCount}` } }));
jest.mock('expo-application', () => ({ getAndroidId: () => mockAndroidId() }), { virtual: true });
// Each call is a fresh app launch.
const launch = () => { let key!: () => Promise<string | undefined>; jest.isolateModules(() => { key = require('../src/features/welcome-offer/deviceKey').welcomeDeviceKey; }); return key; };
beforeEach(() => { mockStore.clear(); mockCount = 0; mockPlatform.OS = 'ios'; mockSecure.getItemAsync.mockClear(); });

it('creates one install ID and keeps it across launches', async () => {
  const first = await launch()();
  expect(first).toMatch(/^[0-9a-f-]{36}$/);
  expect(await launch()()).toBe(first);
});
it('creates only one ID when several requests start together', async () => {
  const key = launch();
  const keys = await Promise.all([key(), key(), key()]);
  expect(new Set(keys).size).toBe(1);
  expect(mockCount).toBe(1);
});
it('adds the Android ID on Android, and works without it', async () => {
  mockPlatform.OS = 'android';
  const first = await launch()();
  expect(first).toMatch(/\.dd96dec43fb81c97$/);
  mockAndroidId.mockImplementationOnce(() => { throw new Error('no native module'); });
  expect(await launch()()).toBe(first!.split('.')[0]);
});
it('sends nothing when secure storage fails, and tries again next time', async () => {
  const key = launch();
  mockSecure.getItemAsync.mockRejectedValueOnce(new Error('locked'));
  expect(await key()).toBeUndefined();
  expect(await key()).toMatch(/^[0-9a-f-]{36}$/);
});
