// For .github/workflows/customer-pr-preview.yml: can this pull request reach a
// test phone as an update, or does it need a new build? An update may only
// carry JavaScript; sending it to a build with other native code crashes.
const { execFileSync } = require('node:child_process');
const { sourceIdentity } = require('./ota/native-compatibility.cjs');

function plan(nativeChanged, buildLabel) {
  if (!nativeChanged) return { kind: 'update', note: 'published to the `pr-preview` channel. Open the PR preview app, wait a few seconds, close it fully and open it again.' };
  if (buildLabel) return { kind: 'build', note: 'native files changed, so an Android build was started. Install it from the Builds page on expo.dev when it is ready.' };
  return { kind: 'none', note: 'native files changed, so this cannot be sent as an update. Add the label `preview-build` to start an Android build (it uses one build from the monthly Expo quota).' };
}
module.exports = { plan };

if (require.main === module) {
  const base = execFileSync('git', ['merge-base', process.env.BASE_SHA, 'HEAD'], { encoding: 'utf8' }).trim();
  const { kind, note } = plan(sourceIdentity(base) !== sourceIdentity('HEAD'), process.env.BUILD_LABEL === 'true');
  console.log(`kind=${kind}\nnote=${note}`);
}
