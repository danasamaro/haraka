import serverless from 'serverless-http';
import app from '../../src/app.js';
// Netlify redirects /api/* and /uploads/* here (see netlify.toml). binary: images go back base64-encoded.
export const handler = serverless(app, { basePath: '/.netlify/functions/api', binary: ['image/*'] });
