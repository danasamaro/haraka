import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { prod, ORIGINS, TRUST_PROXY } from './config.js';
import { looseLimiter } from './limits.js';
import { authRouter } from './auth.js';
import { publicRouter } from './public.js';
import { adminRouter } from './admin.js';
import { imagesRouter } from './images.js';

// The Express app, with no listen() and no timers, so it runs the same on a normal server and as a Netlify Function.
const app = express();
app.set('trust proxy', TRUST_PROXY);
app.disable('x-powered-by');
app.get('/healthz', (q, s) => s.json({ ok: true })); // for a host's health check (before the HTTPS redirect)
if (prod) app.use((q, s, n) => (q.secure ? n() : s.redirect(301, 'https://' + q.get('host') + q.originalUrl))); // force HTTPS
app.use(helmet({ hsts: { maxAge: 31536000, includeSubDomains: true, preload: true }, crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use('/api', looseLimiter({ windowMs: 60e3, limit: 300 }));

// CSRF: SameSite=Strict cookie + custom header + Origin check on every state-changing request
app.use((req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const o = req.get('origin');
  if (o && !ORIGINS.includes(o)) return res.status(403).json({ error: 'Bad origin', code: 'FORBIDDEN' });
  if (req.get('x-requested-with') !== 'haraka') return res.status(403).json({ error: 'Missing header', code: 'FORBIDDEN' });
  next();
});

app.use('/uploads', imagesRouter);
app.use('/api/auth', authRouter);
app.use('/api/admin', adminRouter);
app.use('/api', publicRouter);
app.use((q, s) => s.status(404).json({ error: 'Not found', code: 'NOT_FOUND' }));
app.use((e, q, s, n) => { // never leak stack traces
  if (e?.code === 'P2002') return s.status(409).json({ error: 'That value already exists (slug, SKU or size and colour)', code: 'DUPLICATE' });
  if (e?.type === 'entity.parse.failed') return s.status(400).json({ error: 'Invalid JSON', code: 'INVALID_INPUT' });
  const st = e.status || 500;
  if (st >= 500) console.error(e);
  s.status(st).json(st >= 500 ? { error: 'Server error', code: 'SERVER_ERROR' } : { error: e.message, code: e.code, details: e.details });
});
export default app;
