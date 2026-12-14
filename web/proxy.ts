import { NextResponse, type NextRequest } from 'next/server';

const API = process.env.API_URL || 'http://localhost:4000';

/**
 * Forwards /api and /uploads to the API and tells it who the visitor really is.
 * The API only trusts x-haraka-client-ip together with the shared PROXY_SECRET, so visitors cannot fake it.
 */
export function proxy(req: NextRequest) {
  const h = new Headers(req.headers);
  h.delete('x-haraka-client-ip'); h.delete('x-haraka-proxy-secret'); // never accept these from the outside
  const xff = req.headers.get('x-forwarded-for')?.split(',').map(s => s.trim()).filter(Boolean);
  const ip = req.headers.get('x-nf-client-connection-ip') ?? xff?.[xff.length - 1] ?? ''; // Netlify's header, else the last hop's view
  if (process.env.PROXY_SECRET && ip) { h.set('x-haraka-client-ip', ip); h.set('x-haraka-proxy-secret', process.env.PROXY_SECRET); }
  return NextResponse.rewrite(new URL(req.nextUrl.pathname + req.nextUrl.search, API), { request: { headers: h } });
}
export const config = { matcher: ['/api/:path*', '/uploads/:path*'] };
