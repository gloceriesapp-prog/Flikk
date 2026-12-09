// Read-only build gate: never prints credentials or deploys anything.
const { validateApiUrl } = require('../../../packages/shared/config/api-url.cjs');
const failures = [];
const { DEMO, isDemoVariant, validateDemoApiUrl } = require('../config/app-variant.cjs');
const demo = isDemoVariant(process.env);
if (demo) {
  try { validateDemoApiUrl(process.env.EXPO_PUBLIC_API_URL); } catch (error) { failures.push(error.message); }
}
if (process.env.CUSTOMER_DIRECT_IOS_RELEASE === 'true') {
  try {
    require('./ios-release-config.cjs').verifyIosRelease(process.env);
    require('./ota/native-compatibility.cjs').verifySourceCommit(process.env.EXPO_PUBLIC_SOURCE_COMMIT);
    require('./ota/native-compatibility.cjs').checkNativeRelease(process.env.OTA_NATIVE_BUILD_COMMIT, 'ios');
  }
  catch (error) { failures.push(error.message); }
}
try { validateApiUrl(process.env.EXPO_PUBLIC_API_URL, false); } catch { failures.push('Configure an HTTPS release API URL.'); }
for (const name of ['EXPO_PUBLIC_SENTRY_DSN', 'SENTRY_ORG', 'SENTRY_PROJECT', 'SENTRY_AUTH_TOKEN']) {
  if (!process.env[name]?.trim()) failures.push(`Missing ${name}.`);
}
for (const name of Object.keys(process.env)) {
  if (/^EXPO_PUBLIC_(RAZORPAY_(KEY_SECRET|WEBHOOK_SECRET)|.*SECRET)/.test(name)) failures.push(`${name} must not be a public (bundled) variable.`);
}
if (process.env.EXPO_PUBLIC_SENTRY_DSN) {
  try { if (new URL(process.env.EXPO_PUBLIC_SENTRY_DSN).protocol !== 'https:') throw new Error(); }
  catch { failures.push('Sentry DSN must be an HTTPS URL.'); }
}
try {
  const { expo } = require('../app.config.js');
  const manifest = require('../package.json');
  if (!expo.ios?.infoPlist?.NSPhotoLibraryUsageDescription?.trim()) failures.push('Missing NSPhotoLibraryUsageDescription (Apple ITMS-90683).');
  if (expo.updates?.checkAutomatically !== 'ON_ERROR_RECOVERY' || expo.updates?.fallbackToCacheTimeout !== 0) failures.push('Updates must download without a startup wait or forced reload.');
  if (manifest.version !== expo.version) failures.push('package.json and app.config.js versions must match.');
  if (expo.runtimeVersion !== require('../native-runtime.json').android || expo.ios?.runtimeVersion !== (demo ? `${require('../native-runtime.json').ios}-demo-1` : require('../native-runtime.json').ios)) failures.push('Native release runtimes must match native-runtime.json.');
  const releasePlugin = expo.plugins?.find(p => Array.isArray(p) && p[0] === './plugins/withAndroidReleaseQuality.cjs');
  if (!releasePlugin) failures.push('Android release optimization plugin is missing.');
  else if (releasePlugin[1]?.releaseBuild !== true) failures.push('Android release network hardening is not enabled.');
  // Both shipped platforms use Google Maps. Refuse an iOS release that would
  // silently fall back to Apple Maps because its native SDK key was omitted.
  if (process.env.EAS_BUILD_PLATFORM === 'ios' && !expo.ios?.config?.googleMapsApiKey) {
    failures.push('Missing IOS_GOOGLE_MAPS_API_KEY for the iOS Google Maps release.');
  }
  if (process.env.EAS_BUILD_PLATFORM !== 'ios' && !expo.android?.config?.googleMaps?.apiKey) {
    failures.push('Missing ANDROID_GOOGLE_MAPS_API_KEY (or GOOGLE_MAPS_API_KEY).');
  }
  if (expo.name !== (demo ? DEMO.name : 'Gloceries')) failures.push('Unexpected customer app name.');
  if (expo.scheme !== (demo ? DEMO.scheme : 'gloceries')) failures.push('Unexpected customer deep-link scheme.');
  if (expo.ios?.bundleIdentifier !== (demo ? DEMO.bundleIdentifier : 'com.gloceries.customer')) failures.push('Unexpected customer iOS bundle identifier.');
  if (demo && expo.updates?.requestHeaders?.['expo-channel-name'] !== DEMO.channel) failures.push('Demo builds must use the demo update channel.');
  if (!expo.extra?.eas?.projectId) failures.push('Missing extra.eas.projectId.');
} catch (error) { failures.push(`app.config.js failed to load: ${error.message}`); }
if (failures.length) { console.error(failures.join('\n')); process.exitCode = 1; }
else console.log('Customer release configuration verified. Device and provider tests are still required.');
