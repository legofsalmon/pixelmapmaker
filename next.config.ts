import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  turbopack: {
    resolveAlias: {
      // Its files import each other in circles, and joined up by Turbopack they
      // start in the wrong order and the DWG reader never loads. This is the
      // same library as its makers join it up themselves.
      '@node-projects/acad-ts': './node_modules/@node-projects/acad-ts/dist/index-min.js',
    },
  },
};

export default nextConfig;
