// Public configuration preflight. Does not read local dotenv files or contact services.
const { DEMO, isDemoVariant, validateDemoApiUrl } = require('../config/app-variant.cjs');

function verifyDemo(env) {
  if (!isDemoVariant(env)) throw new Error('Select CUSTOMER_APP_VARIANT=demo for the demo build.');
  const { build } = require('../eas.json');
  const profile = build.demo;
  if (profile.developmentClient !== false || profile.distribution !== 'internal' || profile.environment !== 'production' || profile.channel !== DEMO.channel || profile.ios?.buildConfiguration !== 'Release' || profile.ios?.simulator !== false) {
    throw new Error('The demo profile must be an internal physical-iPhone Release build on its own channel and hosted API environment.');
  }
  if (env.CUSTOMER_UPDATE_CHANNEL && env.CUSTOMER_UPDATE_CHANNEL !== DEMO.channel) throw new Error('Use the demo update channel.');
  if (env.EXPO_PUBLIC_API_FOLLOW_METRO_HOST === 'true') throw new Error('Demo builds cannot follow a Metro host.');
  return { name: DEMO.name, bundleIdentifier: DEMO.bundleIdentifier, channel: DEMO.channel, apiOrigin: new URL(validateDemoApiUrl(env.EXPO_PUBLIC_API_URL)).origin };
}

if (require.main === module) {
  try { console.log(JSON.stringify(verifyDemo(process.env), null, 2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = { verifyDemo };
