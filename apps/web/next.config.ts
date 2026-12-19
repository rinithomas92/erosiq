import type { NextConfig } from 'next';

// Static security headers for everything (Controls "Headers"). Pages also get the strict nonce-based
// Content-Security-Policy and Permissions-Policy from proxy.ts (the camera is allowed on the ErosShield selfie step
// only); this one covers files and API responses.
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Content-Security-Policy', value: "default-src 'none'; frame-ancestors 'none'" },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'Referrer-Policy', value: 'strict-origin' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ['@erosiq/content', '@erosiq/engine'],
  serverExternalPackages: ['@react-pdf/renderer'],
  // The PDF route reads the brand font files at runtime (D-068).
  outputFileTracingIncludes: Object.fromEntries(
    ['/api/reports/[sessionId]/pdf', '/api/reports/[sessionId]/pdf/private'].map((route) => [
      route,
      ['./node_modules/@fontsource/newsreader/files/*.woff', './node_modules/@fontsource/plus-jakarta-sans/files/*.woff', './node_modules/@fontsource/noto-sans-devanagari/files/*.woff'],
    ]),
  ),
  // TODO(Milestone 3+): enable typedRoutes once /auth, /home and the other app routes exist.
  typedRoutes: false,
  // Dev only. The MCP server makes next dev append browser console output to .next/dev/logs, and on this
  // machine that write triggers a recompile and a full page reload on every load (an endless refresh loop).
  experimental: { mcpServer: false },
  async headers() {
    // Files and API responses only; pages get theirs from proxy.ts (two CSP headers would both apply).
    return [
      { source: '/api/:path*', headers: securityHeaders },
      { source: '/brand/:path*', headers: securityHeaders },
      { source: '/:path*', headers: securityHeaders.filter((h) => h.key !== 'Content-Security-Policy' && h.key !== 'Permissions-Policy') },
    ];
  },
};

export default config;
