import crypto from 'node:crypto';
// AES-256-GCM for secrets stored in the DB (TOTP seeds). Key lives in env, not in the DB.
// Generate one with:  node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
const raw = process.env.TOTP_KEY || '';
const key = Buffer.from(raw, 'base64');
if (key.length !== 32) { console.error('TOTP_KEY must be 32 random bytes, base64 encoded (see .env.example)'); process.exit(1); }
export const seal = text => {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return 'v1.' + [iv, c.getAuthTag(), enc].map(b => b.toString('base64')).join('.');
};
export const open = blob => {
  const [v, iv, tag, enc] = String(blob).split('.');
  if (v !== 'v1') throw new Error('bad sealed value');
  const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'));
  d.setAuthTag(Buffer.from(tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(enc, 'base64')), d.final()]).toString('utf8');
};
