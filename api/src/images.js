import { Router } from 'express';
import { db } from './db.js';
import { wrap, err } from './util.js';
import { makeThumb } from './imageProc.js';
// Product photos live in Postgres (table Image) because serverless hosts have no permanent disk.
// <id>.webp is the full photo, <id>-s.webp the small copy used on cards and lists (made at upload; older photos get theirs on first request).
export const imagesRouter = Router();
const NAME = /^([0-9a-f-]{36})(-s)?\.webp$/;
imagesRouter.get('/:file', wrap(async (req, res) => {
  const m = NAME.exec(req.params.file);
  const img = m && (await db.image.findUnique({ where: { id: m[1] } }));
  if (!img) throw err(404, 'Not found', undefined, 'NOT_FOUND');
  let data = img.data;
  if (m[2]) {
    if (img.thumb) data = img.thumb;
    else { try { data = await makeThumb(Buffer.from(img.data)); await db.image.update({ where: { id: img.id }, data: { thumb: data } }); } catch { data = img.data; } } // never fail a page over a thumbnail
  }
  const cache = 'public, max-age=31536000, immutable'; // the file name never changes its content
  res.set({ 'Content-Type': 'image/webp', 'Cache-Control': cache, 'Netlify-CDN-Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' });
  res.send(Buffer.from(data));
}));
