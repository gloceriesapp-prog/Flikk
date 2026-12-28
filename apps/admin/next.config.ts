import type { NextConfig } from "next";
import path from 'node:path';

const nextConfig: NextConfig = {
  turbopack: { root: path.resolve(__dirname, '../..') },
  outputFileTracingRoot: path.resolve(__dirname, '../..'),
  // Admin compiles raw backend/src/**/*.ts, whose relative imports carry
  // explicit NodeNext ".js" extensions (e.g. './errors.js' -> errors.ts).
  // Turbopack cannot rewrite .js->.ts, so the admin build runs on webpack
  // (`next build --webpack`) with this extension alias. See DEPLOY.md.
  experimental: { externalDir: true, extensionAlias: { '.js': ['.ts', '.tsx', '.js'] } },
  // packages/product-form has no node_modules of its own: it uses this app's.
  webpack: (config) => {
    // The extra tsconfig paths only tell tsc where the shared folder's types
    // are. The bundler must not follow them, so it gets just the '@' alias.
    config.resolve.plugins = (config.resolve.plugins ?? []).filter((plugin: object) => plugin.constructor.name !== 'JsConfigPathsPlugin');
    config.resolve.alias['@'] = path.resolve(__dirname, 'src');
    config.module.rules.push({ include: path.resolve(__dirname, '../../packages/product-form'), resolve: { modules: ['node_modules', path.resolve(__dirname, 'node_modules')] } });
    return config;
  },
};

export default nextConfig;
