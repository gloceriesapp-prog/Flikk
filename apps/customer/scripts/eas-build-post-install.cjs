/* global __dirname */
// EAS standalone builds (preview + production + demo) cannot silently ship without release configuration.
if (['production', 'preview', 'demo'].includes(process.env.EAS_BUILD_PROFILE)) {
  if (process.env.EAS_BUILD_PROFILE === 'demo') require('./verify-demo.cjs').verifyDemo(process.env);
  require('./verify-release.cjs');
  require('node:child_process').execFileSync(process.execPath, [require('node:path').join(__dirname, 'exclude-dev-client.cjs')], { stdio: 'inherit' });
}
