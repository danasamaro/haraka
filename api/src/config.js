import path from 'node:path';
export const prod = process.env.NODE_ENV === 'production';
export const ORIGINS = (process.env.SITE_ORIGIN || 'http://localhost:3000').split(',').map(s => s.trim());
export const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || './uploads');
