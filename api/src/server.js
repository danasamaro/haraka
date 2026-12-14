// Normal long-running server (local development, or any VPS/container). On Netlify the function in netlify/functions is used instead.
import 'dotenv/config';
import app from './app.js';
app.listen(process.env.PORT || 4000, () => console.log('API listening'));
