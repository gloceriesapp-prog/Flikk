import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { uuid } from 'expo-modules-core';

const STORE_KEY = 'gloceries_install_id';
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

// Survives a reinstall, unlike the install ID.
function androidId(): string | null {
  if (Platform.OS !== 'android') return null;
  try {
    // require, not import: a binary built before expo-application was added
    // throws here, inside the try, instead of at app start.
    const { getAndroidId } = require('expo-application') as typeof import('expo-application');
    const id = getAndroidId()?.toLowerCase();
    return id && /^[0-9a-f]{8,16}$/.test(id) ? id : null;
  } catch { return null; }
}

async function readOrCreate(): Promise<string> {
  let install = await SecureStore.getItemAsync(STORE_KEY);
  if (!install || !UUID.test(install)) {
    install = uuid.v4().toLowerCase();
    await SecureStore.setItemAsync(STORE_KEY, install);
  }
  const android = androidId();
  return android ? `${install}.${android}` : install;
}

let loading: Promise<string | undefined> | null = null;
// "<random install id>[.<android id>]", sent with quotes and orders so the
// server can spot one device collecting several welcome offers. It never
// identifies the customer, and the server keeps only an HMAC. Any failure or
// slow storage sends nothing: the order goes ahead on the phone number alone.
export function welcomeDeviceKey(): Promise<string | undefined> {
  loading ??= readOrCreate().catch(() => { loading = null; return undefined; });
  let timer: ReturnType<typeof setTimeout>;
  const slow = new Promise<undefined>(resolve => { timer = setTimeout(() => resolve(undefined), 1500); });
  return Promise.race([loading, slow]).finally(() => clearTimeout(timer));
}
