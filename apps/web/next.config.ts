import type { NextConfig } from 'next';

// TODO(technical architecture - mvp.md §Privacy and security, Controls "Headers"): strict
// nonce-based Content-Security-Policy from proxy.ts in Milestone 7. Static headers below now.
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
  { key: 'Referrer-Policy', value: 'strict-origin' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ['@erosiq/content', '@erosiq/engine'],
  // TODO(Milestone 3+): enable typedRoutes once /auth, /home and the other app routes exist.
  typedRoutes: false,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default config;
