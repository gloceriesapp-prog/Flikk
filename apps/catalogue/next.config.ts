import type { NextConfig } from 'next';
import path from 'node:path';

// Imports packages/server-media (R2 upload + media_assets bookkeeping) from the
// repo root, the same way apps/admin does, so trace from there.
const nextConfig: NextConfig = {
  // packages/product-form has no node_modules of its own: it uses this app's.
  experimental: { externalDir: true, extensionAlias: { '.js': ['.ts', '.tsx', '.js'] } },
  webpack: (config) => {
    // The extra tsconfig paths only tell tsc where the shared folder's types
    // are. The bundler must not follow them, so it gets just the '@' alias.
    config.resolve.plugins = (config.resolve.plugins ?? []).filter((plugin: object) => plugin.constructor.name !== 'JsConfigPathsPlugin');
    config.resolve.alias['@'] = path.resolve(__dirname, 'src');
    config.module.rules.push({ include: path.resolve(__dirname, '../../packages/product-form'), resolve: { modules: ['node_modules', path.resolve(__dirname, 'node_modules')] } });
    return config;
  },
  outputFileTracingRoot: path.resolve(__dirname, '../..'),
  turbopack: { root: path.resolve(__dirname, '../..') },
  // The dev badge sits over the phone layout's bottom buttons.
  devIndicators: false,
  // Dev only: open the site at 127.0.0.1 as well as localhost (separate
  // cookies, e.g. a local test sign-in next to a real one).
  allowedDevOrigins: ['127.0.0.1'],
};

export default nextConfig;
