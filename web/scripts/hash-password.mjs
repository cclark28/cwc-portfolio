#!/usr/bin/env node
// Hash a password for ACCESS_SHARED_PASSWORD_HASH (Vercel, type Sensitive).
// Prints only the hash. Never commit the hash or the password.
//
//   node scripts/hash-password.mjs
//     Type the password (hidden), then paste the printed hash into Vercel.
//   printf '%s' "$PASSWORD" | node scripts/hash-password.mjs --stdin
//
// After updating the env var, redeploy the Preview (or Production) deployment.
// Rotating ACCESS_COOKIE_SECRET logs everyone out.

import { randomBytes, scryptSync } from 'node:crypto';
import { stdin as input, stdout as output } from 'node:process';

const N = 16384, R = 8, P = 1, KEYLEN = 32;

function die(msg) {
  console.error(msg);
  process.exit(1);
}

export function hashPassword(password) {
  const normalized = String(password).trim().toLowerCase();
  if (normalized.length < 4) die('Password must be at least 4 characters after trim.');
  const salt = randomBytes(16);
  const hash = scryptSync(normalized, salt, KEYLEN, { N, r: R, p: P, maxmem: 64 * 1024 * 1024 });
  return `scrypt$${N}$${R}$${P}$${salt.toString('base64')}$${hash.toString('base64')}`;
}

async function readPassword() {
  if (process.argv.includes('--stdin')) {
    const chunks = [];
    for await (const c of input) chunks.push(c);
    return Buffer.concat(chunks).toString('utf8').replace(/\r?\n$/, '');
  }
  if (process.argv[2] && !process.argv[2].startsWith('--')) {
    die('Do not pass the password as an argument (it shows up in process lists). Run with no args, or pipe it with --stdin.');
  }
  if (!input.isTTY) die('Run in a terminal, or pipe the password with --stdin.');

  output.write('New password (input hidden): ');
  input.setRawMode?.(true);
  input.resume();
  input.setEncoding('utf8');
  let pw = '';
  await new Promise((resolve, reject) => {
    const onData = (ch) => {
      if (ch === '\n' || ch === '\r') {
        input.setRawMode?.(false);
        input.pause();
        input.off('data', onData);
        output.write('\n');
        resolve();
      } else if (ch === '\u0003') {
        input.setRawMode?.(false);
        reject(new Error('cancelled'));
      } else if (ch === '\u007f' || ch === '\b') {
        pw = pw.slice(0, -1);
      } else {
        pw += ch;
      }
    };
    input.on('data', onData);
  });
  return pw;
}

const password = await readPassword();
const hash = hashPassword(password);
console.log(hash);
console.error(`
Paste the hash above into Vercel → Project → Settings → Environment Variables:
  Name: ACCESS_SHARED_PASSWORD_HASH
  Type: Sensitive
  Environment: Preview (this branch) and/or Production when Charlie says go

Then redeploy. Rotating ACCESS_COOKIE_SECRET at the same time logs everyone out.
`);
