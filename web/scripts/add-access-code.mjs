#!/usr/bin/env node
// Job access codes for charleswclark.com (CWC devops runs this; there is no admin page).
//
// Add a code (prints the plaintext ONCE, stores only the scrypt hash):
//   SANITY_WRITE_TOKEN=... node scripts/add-access-code.mjs --label "Acme" --job "Senior Designer" --days 60
// List codes (no hashes, no plaintext):
//   SANITY_WRITE_TOKEN=... node scripts/add-access-code.mjs --list
// Turn a code off / back on:
//   SANITY_WRITE_TOKEN=... node scripts/add-access-code.mjs --deactivate accessCodes.<id>
//   SANITY_WRITE_TOKEN=... node scripts/add-access-code.mjs --activate accessCodes.<id>
//
// Options for add:
//   --days N        expiry in days (default 60; 0 = never expires)
//   --out FILE      write the plaintext to FILE (chmod 600) instead of stdout
//   --emit-json     do not write to Sanity; print the document JSON (hash only) for
//                   another tool to create. Use with --out so the code is kept.
//
// Env: SANITY_WRITE_TOKEN (Editor token, never commit it), optional SANITY_PROJECT_ID
// (default smatdclo) and SANITY_DATASET (default site).
// Docs are stored as accessCodes.<uuid>: a dotted "path" id, which Sanity never serves
// to the public API even though the `site` dataset is public-read.

import { randomBytes, randomInt, randomUUID, scryptSync } from 'node:crypto';
import { writeFileSync, chmodSync } from 'node:fs';
import { WORDS } from './access-words.mjs';

const PROJECT = process.env.SANITY_PROJECT_ID || 'smatdclo';
const DATASET = process.env.SANITY_DATASET || 'site';
const API = `https://${PROJECT}.api.sanity.io/v2024-08-01`;
const N = 16384, R = 8, P = 1, KEYLEN = 32;

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const v = process.argv[i + 1];
  return v === undefined || v.startsWith('--') ? true : v;
}

function die(msg) {
  console.error(msg);
  process.exit(1);
}

export function makeCode() {
  const a = WORDS[randomInt(WORDS.length)];
  let b = WORDS[randomInt(WORDS.length)];
  while (b === a) b = WORDS[randomInt(WORDS.length)];
  return `${a}-${b}-${randomInt(10, 100)}`;
}

export function hashCode(code) {
  const salt = randomBytes(16);
  const hash = scryptSync(code.trim().toLowerCase(), salt, KEYLEN, { N, r: R, p: P, maxmem: 64 * 1024 * 1024 });
  return `scrypt$${N}$${R}$${P}$${salt.toString('base64')}$${hash.toString('base64')}`;
}

function token() {
  const t = process.env.SANITY_WRITE_TOKEN;
  if (!t) die('Set SANITY_WRITE_TOKEN (a Sanity Editor token for project smatdclo). Never commit it.');
  return t;
}

async function sanity(path, body) {
  const res = await fetch(`${API}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) die(`Sanity error ${res.status}: ${JSON.stringify(json).slice(0, 300)}`);
  return json;
}

async function list() {
  const q = encodeURIComponent(
    `*[_type=="accessCode" && _id in path("accessCodes.*")] | order(createdAt desc){_id,label,jobTitle,active,createdAt,expiresAt,lastUsedAt,useCount}`,
  );
  const { result } = await sanity(`/data/query/${DATASET}?perspective=raw&query=${q}`);
  if (!result.length) return console.log('No access codes yet.');
  console.table(
    result.map((d) => ({
      id: d._id,
      label: d.label,
      job: d.jobTitle || '',
      active: d.active,
      expires: d.expiresAt ? d.expiresAt.slice(0, 10) : 'never',
      lastUsed: d.lastUsedAt || '—',
      uses: d.useCount || 0,
    })),
  );
}

async function setActive(id, active) {
  if (!String(id).startsWith('accessCodes.')) die('Pass the full id, e.g. accessCodes.1234…');
  await sanity(`/data/mutate/${DATASET}`, { mutations: [{ patch: { id, set: { active } } }] });
  console.log(`${id} is now ${active ? 'active' : 'deactivated'} (takes effect within ~1 minute).`);
}

async function add() {
  const label = arg('label');
  if (!label || label === true) die('Missing --label "Company" (e.g. --label "Acme Corp").');
  const job = arg('job', '');
  const days = Number(arg('days', 60));
  if (!Number.isFinite(days) || days < 0) die('--days must be a number (0 = never expires).');
  const out = arg('out');

  const code = makeCode();
  const now = new Date();
  const doc = {
    _id: `accessCodes.${randomUUID()}`,
    _type: 'accessCode',
    label: String(label),
    jobTitle: job === true ? '' : String(job),
    codeHash: hashCode(code),
    active: true,
    createdAt: now.toISOString(),
    expiresAt: days > 0 ? new Date(now.getTime() + days * 86400000).toISOString() : null,
    useCount: 0,
    accessLog: [],
  };

  if (arg('emit-json')) {
    if (!out || out === true) die('--emit-json needs --out FILE so the plaintext code is kept somewhere.');
  } else {
    await sanity(`/data/mutate/${DATASET}`, { mutations: [{ create: doc }] });
  }

  if (out && out !== true) {
    writeFileSync(out, `${code}\n`, { mode: 0o600 });
    chmodSync(out, 0o600);
    console.error(`Code for "${doc.label}" written to ${out} (chmod 600).`);
  } else {
    console.log(`\nAccess code for ${doc.label}${doc.jobTitle ? ` — ${doc.jobTitle}` : ''}:\n\n  ${code}\n`);
    console.log('Shown once. It is stored only as a hash.');
  }
  console.error(`id: ${doc._id}  expires: ${doc.expiresAt ? doc.expiresAt.slice(0, 10) : 'never'}`);
  if (arg('emit-json')) console.log(JSON.stringify(doc));
}

if (arg('list')) await list();
else if (arg('deactivate')) await setActive(arg('deactivate'), false);
else if (arg('activate')) await setActive(arg('activate'), true);
else await add();
