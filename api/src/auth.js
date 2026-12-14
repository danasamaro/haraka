import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { z } from 'zod';
import { limiter as mkLimiter } from './limits.js';
import { maybeSweep } from './maint.js';
import { authenticator } from 'otplib';
import { db } from './db.js';
import { wrap, parse, err, audit } from './util.js';
import { prod, SESSION_TTL as TTL, SESSION_MAX } from './config.js';
import { seal, open } from './crypto.js';

authenticator.options = { window: 1 }; // tolerate 30s of clock drift either way
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
const DUMMY = await bcrypt.hash('not-a-real-password', 12); // equalises timing for unknown emails
const cookieOpts = { httpOnly: true, secure: prod, sameSite: 'strict', maxAge: TTL, path: '/' };

export async function requireAuth(req, res, next) {
  try {
    const t = req.cookies?.sid;
    if (!t) throw err(401, 'Sign in required', undefined, 'AUTH_REQUIRED');
    const s = await db.session.findUnique({ where: { id: sha(t) }, include: { user: true } });
    const now = Date.now();
    if (!s || s.expiresAt.getTime() < now || now - s.createdAt.getTime() > SESSION_MAX || s.user.disabled) {
      if (s) await db.session.delete({ where: { id: s.id } }).catch(() => {});
      throw err(401, 'Sign in required', undefined, 'AUTH_REQUIRED');
    }
    await db.session.update({ where: { id: s.id }, data: { expiresAt: new Date(now + TTL) } });
    req.user = s.user; req.sid = s.id;
    next();
  } catch (e) { next(e); }
}
// SUPER_ADMIN always passes. requireRole() with no args = super admin only.
export const requireRole = (...roles) => (req, res, next) =>
  req.user.role === 'SUPER_ADMIN' || roles.includes(req.user.role) ? next() : next(err(403, 'Not allowed', undefined, 'FORBIDDEN'));

// Returns the 30s window number the code belongs to, or null. A window can be used once (no replay).
function totpStep(secretSealed, code) {
  const d = authenticator.checkDelta(code, open(secretSealed));
  return d === null ? null : Math.floor(Date.now() / 30000) + d;
}
async function consumeStep(user, step) {
  const r = await db.user.updateMany({ where: { id: user.id, totpLastStep: { lt: step } }, data: { totpLastStep: step } });
  return r.count === 1;
}

export const authRouter = Router();
// Only FAILED attempts count. The "now enter your 6-digit code" step is not a failure.
const limiter = mkLimiter({
  name: 'login', windowMs: 15 * 60e3, limit: 5,
  requestWasSuccessful: (req, res) => res.statusCode < 400 || res.locals.needCode === true,
  skipSuccessfulRequests: true, message: { error: 'Too many attempts. Try again in 15 minutes.', code: 'RATE_LIMITED' },
});
const LoginIn = z.object({ email: z.string().email().max(200), password: z.string().min(1).max(200), code: z.string().length(6).optional() });

authRouter.post('/login', limiter, wrap(async (req, res) => {
  const b = parse(LoginIn, req.body);
  const u = await db.user.findUnique({ where: { email: b.email.toLowerCase() } });
  const ok = await bcrypt.compare(b.password, u?.passwordHash ?? DUMMY);
  const now = new Date();
  const locked = !!(u?.lockedUntil && u.lockedUntil > now);
  const fail = async () => {
    // while locked we change nothing: hammering a locked account must not extend the lock forever
    if (u && !locked) {
      const base = u.lockedUntil && u.lockedUntil <= now ? 0 : u.failed; // an expired lock starts a fresh count
      const f = base + 1;
      await db.user.update({ where: { id: u.id }, data: { failed: f, lockedUntil: f >= 5 ? new Date(Date.now() + 15 * 60e3) : null } });
    }
    throw err(401, 'Email or password is incorrect', undefined, 'BAD_CREDENTIALS'); // same message for every failure
  };
  if (!u || u.disabled || locked || !ok) await fail();
  let step = null;
  if (u.totpEnabled) {
    if (!b.code) { res.locals.needCode = true; return res.status(401).json({ error: 'Enter your 6-digit code', code: 'NEED_CODE', needCode: true }); }
    step = totpStep(u.totpSecret, b.code);
    if (step === null || !(await consumeStep(u, step))) await fail();
  }
  const token = crypto.randomBytes(32).toString('hex'); // fresh session id on every login
  await db.session.create({ data: { id: sha(token), userId: u.id, expiresAt: new Date(Date.now() + TTL) } });
  await db.user.update({ where: { id: u.id }, data: { failed: 0, lockedUntil: null } });
  res.cookie('sid', token, cookieOpts).json({ user: { email: u.email, name: u.name, role: u.role, totp: u.totpEnabled } });
  audit(u, 'login', 'user', u.id);
  await maybeSweep();
}));

authRouter.post('/logout', wrap(async (req, res) => {
  if (req.cookies?.sid) await db.session.deleteMany({ where: { id: sha(req.cookies.sid) } }); // invalidated on the server
  res.clearCookie('sid', { ...cookieOpts, maxAge: undefined }).json({ ok: true });
}));

authRouter.get('/me', requireAuth, (req, res) => res.json({ email: req.user.email, name: req.user.name, role: req.user.role, totp: req.user.totpEnabled }));

// Sensitive account changes need the password again, so a stolen session alone is not enough.
const recheck = async (user, password) => {
  if (!(await bcrypt.compare(password, user.passwordHash))) throw err(403, 'Password is incorrect', undefined, 'BAD_CREDENTIALS');
};
const sensitive = mkLimiter({ name: 'sensitive', windowMs: 15 * 60e3, limit: 10, message: { error: 'Too many attempts. Try again later.', code: 'RATE_LIMITED' } });

authRouter.post('/2fa/setup', requireAuth, sensitive, wrap(async (req, res) => {
  const { password } = parse(z.object({ password: z.string().min(1).max(200) }), req.body);
  await recheck(req.user, password);
  if (req.user.totpEnabled) throw err(409, 'Two-factor is already on. Turn it off first.', undefined, '2FA_ALREADY_ON');
  const secret = authenticator.generateSecret();
  await db.user.update({ where: { id: req.user.id }, data: { totpSecret: seal(secret), totpEnabled: false } });
  res.json({ otpauth: authenticator.keyuri(req.user.email, (await db.setting.findUnique({ where: { key: 'storeName' } }))?.value || 'Haraka', secret), secret }); // render the otpauth as a QR in the frontend
}));
authRouter.post('/2fa/enable', requireAuth, sensitive, wrap(async (req, res) => {
  const { code } = parse(z.object({ code: z.string().length(6) }), req.body);
  const step = req.user.totpSecret ? totpStep(req.user.totpSecret, code) : null;
  if (step === null || !(await consumeStep(req.user, step))) throw err(400, 'Code is not valid', undefined, 'BAD_CODE');
  await db.user.update({ where: { id: req.user.id }, data: { totpEnabled: true } });
  audit(req.user, '2fa_enabled', 'user', req.user.id);
  res.json({ ok: true });
}));
authRouter.post('/2fa/disable', requireAuth, sensitive, wrap(async (req, res) => {
  const b = parse(z.object({ password: z.string().min(1).max(200), code: z.string().length(6) }), req.body);
  await recheck(req.user, b.password);
  const step = req.user.totpEnabled ? totpStep(req.user.totpSecret, b.code) : null;
  if (step === null || !(await consumeStep(req.user, step))) throw err(400, 'Code is not valid', undefined, 'BAD_CODE');
  await db.user.update({ where: { id: req.user.id }, data: { totpEnabled: false, totpSecret: null } });
  audit(req.user, '2fa_disabled', 'user', req.user.id);
  res.json({ ok: true });
}));

authRouter.post('/password', requireAuth, sensitive, wrap(async (req, res) => {
  const b = parse(z.object({ current: z.string().min(1).max(200), next: z.string().min(12).max(200) }), req.body);
  await recheck(req.user, b.current);
  await db.user.update({ where: { id: req.user.id }, data: { passwordHash: await bcrypt.hash(b.next, 12) } });
  await db.session.deleteMany({ where: { userId: req.user.id, id: { not: req.sid } } }); // sign out every other device
  audit(req.user, 'password_changed', 'user', req.user.id);
  res.json({ ok: true });
}));
