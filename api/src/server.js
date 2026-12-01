import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { prod, ORIGINS, UPLOAD_DIR } from './config.js';
import { authRouter } from './auth.js';
import { publicRouter } from './public.js';
import { adminRouter } from './admin.js';

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
if (prod) app.use((q, s, n) => (q.secure ? n() : s.redirect(301, 'https://' + q.get('host') + q.originalUrl))); // force HTTPS
app.use(helmet({ hsts: { maxAge: 31536000, includeSubDomains: true, preload: true }, crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use('/api', rateLimit({ windowMs: 60e3, limit: 120, standardHeaders: true, legacyHeaders: false }));

// CSRF: SameSite=Strict cookie + custom header + Origin check on every state-changing request
app.use((req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const o = req.get('origin');
  if (o && !ORIGINS.includes(o)) return res.status(403).json({ error: 'Bad origin' });
  if (req.get('x-requested-with') !== 'haraka') return res.status(403).json({ error: 'Missing header' });
  next();
});

app.use('/uploads', express.static(UPLOAD_DIR, { index: false, dotfiles: 'deny', maxAge: '7d' }));
app.use('/api/auth', authRouter);
app.use('/api/admin', adminRouter);
app.use('/api', publicRouter);
app.use((q, s) => s.status(404).json({ error: 'Not found' }));
app.use((e, q, s, n) => { // never leak stack traces
  const st = e.status || 500;
  if (st >= 500) console.error(e);
  s.status(st).json({ error: st >= 500 ? 'Server error' : e.message, details: e.details });
});
app.listen(process.env.PORT || 4000, () => console.log('API listening'));
