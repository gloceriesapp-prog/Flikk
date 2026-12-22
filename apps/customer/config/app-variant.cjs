// Public app identity and URL rules, shared by Expo config and the app bundle.
// Keep this module free of Node-only APIs: Metro also imports its URL guard.
const { validateApiUrl } = require('../../../packages/shared/config/api-url.cjs');

const DEMO = Object.freeze({
  name: 'Gloceries Demo', scheme: 'gloceries-demo', bundleIdentifier: 'com.gloceries.customer.demo', channel: 'demo',
});

function isDemoVariant(env) {
  const variant = env.CUSTOMER_APP_VARIANT;
  if (variant && !['demo', 'production'].includes(variant)) throw new Error('Unsupported customer app variant.');
  if (env.EAS_BUILD_PROFILE === 'demo' && variant && variant !== 'demo') throw new Error('The demo build requires the demo app variant.');
  const demo = variant === 'demo' || env.EAS_BUILD_PROFILE === 'demo';
  if (demo && (env.EAS_BUILD_PROFILE === 'production' || env.CUSTOMER_DIRECT_IOS_RELEASE === 'true' || env.CUSTOMER_DIRECT_ANDROID_RELEASE === 'true')) {
    throw new Error('Demo identity cannot be used for a production release.');
  }
  if (demo && env.EAS_BUILD_PLATFORM && env.EAS_BUILD_PLATFORM !== 'ios') throw new Error('The demo profile currently supports physical iPhones only.');
  return demo;
}

function validateDemoApiUrl(value) {
  return validateApiUrl(value, false);
}

module.exports = { DEMO, isDemoVariant, validateDemoApiUrl };
