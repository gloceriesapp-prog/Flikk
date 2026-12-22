module.exports = function (api) {
  api.cache(true);
  return {
    plugins: ['./scripts/babel-direct-icons.cjs'],
    presets: [['babel-preset-expo', { jsxImportSource: 'nativewind' }], 'nativewind/babel'],
  };
};
