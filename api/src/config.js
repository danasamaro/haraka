export const prod = process.env.NODE_ENV === 'production';
export const ORIGINS = (process.env.SITE_ORIGIN || 'http://localhost:3000').split(',').map(s => s.trim());
// How many reverse proxies sit in front of this server. Wrong value = every visitor shares one IP
// (limits hit everybody) or clients can fake their IP. Render/Railway alone = 1. Netlify proxy -> Render = 2.
export const TRUST_PROXY = Number(process.env.TRUST_PROXY ?? 1);
export const SESSION_TTL = 30 * 60e3;          // idle timeout (sliding)
export const SESSION_MAX = 12 * 60 * 60e3;     // absolute lifetime, even if active
