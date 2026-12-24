import type { NextConfig } from 'next';
import path from 'node:path';

// Imports packages/server-media (R2 upload + media_assets bookkeeping) from the
// repo root, the same way apps/admin does, so trace from there.
const nextConfig: NextConfig = {
  outputFileTracingRoot: path.resolve(__dirname, '../..'),
  turbopack: { root: path.resolve(__dirname, '../..') },
  // The dev badge sits over the phone layout's bottom buttons.
  devIndicators: false,
};

export default nextConfig;
