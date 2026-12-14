import rateLimit from 'express-rate-limit';
import { db } from './db.js';
import { clientIp } from './ip.js';

// Serverless functions have no shared memory, so counters live in Postgres (table RateLimit).
class PgStore {
  constructor(prefix) { this.prefix = prefix; this.localKeys = false; }
  init(o) { this.windowMs = o.windowMs; }
  async increment(key) {
    const now = new Date(), reset = new Date(now.getTime() + this.windowMs), k = this.prefix + key;
    const n = now.toISOString(), r = reset.toISOString(); // sent as text and cast, so the server time zone never matters
    const rows = await db.$queryRaw`
      INSERT INTO "RateLimit" ("key","hits","resetAt") VALUES (${k}, 1, ${r}::timestamp)
      ON CONFLICT ("key") DO UPDATE SET
        "hits" = CASE WHEN "RateLimit"."resetAt" <= ${n}::timestamp THEN 1 ELSE "RateLimit"."hits" + 1 END,
        "resetAt" = CASE WHEN "RateLimit"."resetAt" <= ${n}::timestamp THEN ${r}::timestamp ELSE "RateLimit"."resetAt" END
      RETURNING "hits", "resetAt"`;
    return { totalHits: Number(rows[0].hits), resetTime: new Date(rows[0].resetAt) };
  }
  async decrement(key) { await db.$executeRaw`UPDATE "RateLimit" SET "hits" = GREATEST("hits" - 1, 0) WHERE "key" = ${this.prefix + key}`; }
  async resetKey(key) { await db.$executeRaw`DELETE FROM "RateLimit" WHERE "key" = ${this.prefix + key}`; }
}
/** Shared (database-backed) limiter for the sensitive routes. `name` keeps each limiter's counters apart. */
export const limiter = ({ name, ...opts }) => rateLimit({ standardHeaders: true, legacyHeaders: false, keyGenerator: clientIp, store: new PgStore(name + ':'), ...opts });
/** Cheap in-memory limiter for the global per-IP cap (best effort per instance; the DB-backed ones above are the real protection). */
export const looseLimiter = opts => rateLimit({ standardHeaders: true, legacyHeaders: false, keyGenerator: clientIp, ...opts });
