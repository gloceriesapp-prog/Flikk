/* global __dirname */
// OTA only for the separate Demo app. Native changes require another demo build.
const { spawnSync } = require('node:child_process');
const { checkCompatibility } = require('./ota/native-compatibility.cjs');

function updateArgs(message) {
  if (!message?.trim()) throw new Error('Provide a short demo update message.');
  return ['update', '--channel', 'demo', '--platform', 'ios', '--environment', 'production', '--message', message.trim()];
}
function updateEnv(env) {
  const next = { ...env, APP_ENV: 'production', CUSTOMER_APP_VARIANT: 'demo', CUSTOMER_UPDATE_CHANNEL: 'demo', CUSTOMER_OTA_PLATFORM: 'ios', EXPO_NO_DOTENV: '1', EXPO_PUBLIC_API_FOLLOW_METRO_HOST: 'false' };
  // The selected EAS environment supplies the hosted endpoint.
  delete next.EXPO_PUBLIC_API_URL;
  delete next.EAS_BUILD_PROFILE;
  return next;
}
if (require.main === module) {
  try {
    const args = updateArgs(process.argv.slice(2).join(' '));
    checkCompatibility(process.env.DEMO_NATIVE_BUILD_COMMIT);
    const result = spawnSync('eas', args, { cwd: require('node:path').resolve(__dirname, '..'), env: updateEnv(process.env), stdio: 'inherit' });
    if (result.error) throw result.error;
    process.exitCode = result.status ?? 1;
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = { updateArgs, updateEnv };
