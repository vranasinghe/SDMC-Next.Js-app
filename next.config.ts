import type { NextConfig } from 'next';
import { allPages, getStaticContent } from './src/config/index.ts';
import { legacyRedirects } from './src/lib/routing/redirects.ts';
import { securityHeaders } from './src/lib/security/headers.ts';

// Runtime server hosting (docs/admin/08_DEPLOYMENT_GUIDE.md). The integrated CMS needs request-time
// database reads, authentication and Server Actions, so the static export (decision D-1, M10) is
// retired: `npm run build` produces a Node.js server (`output: 'standalone'`, started with
// `npm start` or `node .next/standalone/server.js`).
//
//   headers()    the static security headers on every response; the per-request nonce CSP is
//                added by src/proxy.ts
//   redirects()  the legacy `.html` → route table (one permanent hop, explicit entries only)
const isProduction = process.env.SDMC_ENV === 'production';

const nextConfig: NextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  poweredByHeader: false,
  // Static (developer-controlled) content and page front-matter are read from site/src at
  // runtime. The application folder is the tracing root (so the standalone output does not
  // depend on the folder name), and those files are traced into the standalone output.
  outputFileTracingRoot: import.meta.dirname,
  outputFileTracingIncludes: {
    // certs/*.crt: the database CA referenced by DATABASE_URL's sslrootcert=certs/… (relative to the
    // working directory). The standalone build also copies it (scripts/prepare-standalone.ts);
    // serverless hosts such as Vercel only ship traced files, so it is traced here as well.
    '/**': ['./site/src/config/**/*.json', './site/src/pages/**/*.html', './site/tests/fixtures/articles.json', './certs/*.crt'],
    // sharp's native libraries (libvips DLLs / .so files) sit beside the .node binary but are not
    // detected by tracing; without them every image upload fails in the standalone server.
    '/admin/**': ['./node_modules/@img/**/*'],
    '/media/**': ['./node_modules/@img/**/*'],
  },
  turbopack: { root: import.meta.dirname },
  serverExternalPackages: ['sharp'],
  // Media Library uploads (images up to 10 MB, validated again on the server).
  experimental: { serverActions: { bodySizeLimit: '11mb' }, proxyClientMaxBodySize: '11mb' },
  // headers() and redirects() are fixed at build time, so a build serves one environment only.
  // src/instrumentation.ts refuses to start the server under a different SDMC_ENV.
  env: { SDMC_BUILD_ENV: isProduction ? 'production' : 'staging' },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders(isProduction) }];
  },
  async redirects() {
    return legacyRedirects(allPages(getStaticContent())).map((r) => ({ ...r, permanent: true }));
  },
};

export default nextConfig;
