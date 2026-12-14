/** @type {import('next').NextConfig} */
export default {
  poweredByHeader: false,
  // /api and /uploads are forwarded to the Express API by proxy.ts (same origin for the browser: first-party cookies, no CORS).
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'X-Frame-Options', value: 'DENY' }, { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
    ] }];
  },
};
