// Prints the two secrets you need. Works the same on Windows, macOS and Linux:  npm run keygen
import crypto from 'node:crypto';
console.log('TOTP_KEY=' + crypto.randomBytes(32).toString('base64'));
console.log('PROXY_SECRET=' + crypto.randomBytes(24).toString('base64url'));
console.log('\nPaste both lines into api/.env. Put the SAME PROXY_SECRET in web/.env.local.');
console.log('Keep TOTP_KEY safe and never change it (it encrypts the 2FA secrets in the database).');
