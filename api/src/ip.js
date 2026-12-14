import crypto from 'node:crypto';
// Real client IP. Behind your own proxy (the Next.js site) the connection IP is the proxy's, so the proxy forwards the
// visitor's IP in a header. We believe that header ONLY when it carries the shared PROXY_SECRET; otherwise anyone could fake it.
export function clientIp(req) {
  const secret = process.env.PROXY_SECRET;
  const given = req.get('x-haraka-proxy-secret');
  if (secret && given && given.length === secret.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(secret))) {
    const ip = req.get('x-haraka-client-ip');
    if (ip) return ip.slice(0, 64);
  }
  return req.ip || 'unknown';
}
