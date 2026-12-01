import { Router } from 'express';
import bcrypt from 'bcrypt';
import crypto from 'node:crypto';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { authenticator } from 'otplib';
import { db } from './db.js';
import { wrap, parse, err, audit } from './util.js';
import { prod } from './config.js';

const TTL = 30 * 60e3; // 30 min sliding session
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
const DUMMY = await bcrypt.hash('not-a-real-password', 12); // equalises timing for unknown emails
const cookieOpts = { httpOnly: true, secure: prod, sameSite: 'strict', maxAge: TTL, path: '/' };

export async function requireAuth(req, res, next) {
  try {
    const t = req.cookies?.sid;
    if (!t) throw err(401, 'Sign in required');
    const s = await db.session.findUnique({ where: { id: sha(t) }, include: { user: true } });
    if (!s || s.expiresAt < new Date() || s.user.disabled) {
      if (s) await db.session.delete({ where: { id: s.id } }).catch(() => {});
      throw err(401, 'Sign in required');
    }
    await db.session.update({ where: { id: s.id }, data: { expiresAt: new Date(Date.now() + TTL) } });
    req.user = s.user;
    next();
  } catch (e) { next(e); }
}
// SUPER_ADMIN always passes. requireRole() with no args = super admin only.
export const requireRole = (...roles) => (req, res, next) =>
  req.user.role === 'SUPER_ADMIN' || roles.includes(req.user.role) ? next() : next(err(403, 'Not allowed'));

export const authRouter = Router();
const limiter = rateLimit({ windowMs: 15 * 60e3, limit: 5, skipSuccessfulRequests: true, message: { error: 'Too many attempts. Try again in 15 minutes.' } });
const LoginIn = z.object({ email: z.string().email().max(200), password: z.string().min(1).max(200), code: z.string().length(6).optional() });

authRouter.post('/login', limiter, wrap(async (req, res) => {
  const b = parse(LoginIn, req.body);
  const u = await db.user.findUnique({ where: { email: b.email.toLowerCase() } });
  const ok = await bcrypt.compare(b.password, u?.passwordHash ?? DUMMY);
  const locked = u?.lockedUntil && u.lockedUntil > new Date();
  const fail = async () => {
    if (u) { const f = u.failed + 1; await db.user.update({ where: { id: u.id }, data: { failed: f, lockedUntil: f >= 5 ? new Date(Date.now() + 15 * 60e3) : u.lockedUntil } }); }
    throw err(401, 'Email or password is incorrect'); // same message for every failure
  };
  if (!u || u.disabled || locked || !ok) await fail();
  if (u.totpEnabled) {
    if (!b.code) return res.status(401).json({ error: 'Enter your 6-digit code', needCode: true });
    if (!authenticator.check(b.code, u.totpSecret)) await fail();
  }
  const token = crypto.randomBytes(32).toString('hex'); // fresh session id on every login
  await db.session.create({ data: { id: sha(token), userId: u.id, expiresAt: new Date(Date.now() + TTL) } });
  await db.user.update({ where: { id: u.id }, data: { failed: 0, lockedUntil: null } });
  res.cookie('sid', token, cookieOpts).json({ user: { email: u.email, name: u.name, role: u.role, totp: u.totpEnabled } });
  audit(u, 'login', 'user', u.id);
}));

authRouter.post('/logout', wrap(async (req, res) => {
  if (req.cookies?.sid) await db.session.deleteMany({ where: { id: sha(req.cookies.sid) } }); // invalidated on the server
  res.clearCookie('sid', { ...cookieOpts, maxAge: undefined }).json({ ok: true });
}));

authRouter.get('/me', requireAuth, (req, res) => res.json({ email: req.user.email, name: req.user.name, role: req.user.role, totp: req.user.totpEnabled }));

authRouter.post('/2fa/setup', requireAuth, wrap(async (req, res) => {
  const secret = authenticator.generateSecret();
  await db.user.update({ where: { id: req.user.id }, data: { totpSecret: secret, totpEnabled: false } });
  res.json({ otpauth: authenticator.keyuri(req.user.email, 'Haraka', secret) }); // render as QR in the frontend
}));
authRouter.post('/2fa/enable', requireAuth, wrap(async (req, res) => {
  const { code } = parse(z.object({ code: z.string().length(6) }), req.body);
  if (!req.user.totpSecret || !authenticator.check(code, req.user.totpSecret)) throw err(400, 'Code is not valid');
  await db.user.update({ where: { id: req.user.id }, data: { totpEnabled: true } });
  audit(req.user, '2fa_enabled', 'user', req.user.id);
  res.json({ ok: true });
}));
