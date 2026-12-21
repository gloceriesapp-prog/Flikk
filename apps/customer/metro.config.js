const path = require('path');
const { getSentryExpoConfig } = require('@sentry/react-native/metro');
const { withNativeWind } = require('nativewind/metro');
const { withCustomerSingletons } = require('./scripts/metro-singletons.cjs');

const config = getSentryExpoConfig(__dirname);

// Customer imports @gloceries/shared (src/api/client.ts) but — unlike partner/
// rider — is NOT a root npm-workspace member, so Expo doesn't auto-detect the
// monorepo and Metro can't walk up to resolve the package. tsc resolves it
// (node walks up to root node_modules/@gloceries/shared), which is why the
// bundle broke but the typecheck didn't. Rather than make customer a workspace
// member (its react is 19.2.3 vs root 19.2.8 — hoisting would give Metro two
// React copies → the dual-context bug rider's metro.config documents), just
// teach Metro where the package lives:
//   - watchFolders: so Metro TRANSFORMS the raw-TS source (shared has no build).
//   - extraNodeModules alias: so `@gloceries/shared` resolves to that dir.
// react/react-native are untouched — customer's own node_modules still wins by
// default resolution order, and shared imports NO react/react-native anyway, so
// nothing pulls root's copy in. Its one peer dep (expo-location) resolves from
// customer's own node_modules, which has it.
const sharedPkg = path.resolve(__dirname, '../../packages/shared');
config.watchFolders = [...(config.watchFolders ?? []), path.resolve(__dirname, '../../packages/product-options')];
config.watchFolders = [...(config.watchFolders ?? []), sharedPkg, path.resolve(__dirname, '../../packages/home-content'), path.resolve(__dirname, '../../packages/localization'), path.resolve(__dirname, '../../packages/today-grid'), path.resolve(__dirname, '../../packages/category-navigation')];
// The sweets catalogue lives outside this app's projectRoot. Metro must
// index both JSON files there, just as it does the other shared packages.
config.watchFolders.push(path.resolve(__dirname, '../../packages/parivar-catalogue'));
config.resolver.extraNodeModules = {
  ...config.resolver.extraNodeModules,
  '@gloceries/shared': sharedPkg,
};
// Metro resolves a watch-folder file's imports up ITS OWN tree (packages/shared
// → packages → root node_modules), none of which hold shared's peer dep
// expo-location — it lives in customer's node_modules. Pin resolution to
// customer's own node_modules so shared's peer imports (and everything else)
// resolve there. Deliberately ONLY customer's dir, never root's: root ships
// react 19.2.8 vs customer's 19.2.3, and adding root here would reintroduce the
// dual-React-context hazard rider's metro.config documents.
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')];

module.exports = withCustomerSingletons(
  withNativeWind(config, { input: './global.css' }),
  __dirname,
);
