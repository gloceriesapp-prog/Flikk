// Affiliate links (apps/landing /join/<CODE>) send Android visitors to Google
// Play with referrer "utm_source=aff_<CODE>&utm_medium=qr". Play hands that
// string to the app after install, so a visitor who skipped the phone step
// still credits whoever invited them: verifyOtp sends the code, and the
// backend uses it only when this sign-in creates a brand-new customer.
import { Platform } from 'react-native';

const CODE = /^[A-HJ-NP-Z2-9]{6}$/;

export function codeFromInstallReferrer(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const m = /(?:^|[&?])utm_source=aff_([A-Za-z0-9]{6})(?:&|$)/.exec(raw);
  const code = m?.[1]?.toUpperCase() ?? null;
  return code && CODE.test(code) ? code : null;
}

// Never throws and never delays sign-in by more than a moment: no referrer,
// iOS, or a build without the native module all just mean "no code".
export async function installReferrerCode(): Promise<string | null> {
  if (Platform.OS !== 'android') return null;
  try {
    // require, not import: a binary built before expo-application was added
    // throws here, inside the try, instead of at app start.
    const { getInstallReferrerAsync } = require('expo-application') as typeof import('expo-application');
    const raw = await Promise.race([
      getInstallReferrerAsync(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
    ]);
    return codeFromInstallReferrer(raw);
  } catch {
    return null;
  }
}
