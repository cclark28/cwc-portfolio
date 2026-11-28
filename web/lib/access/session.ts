// Signed session cookie: base64url(JSON payload) + "." + base64url(HMAC-SHA256).
// Uses Web Crypto only, so it runs in the proxy and in server components alike.

export interface SessionPayload {
  /** Sanity document id of the access code (accessCodes.<uuid>) */
  c: string;
  /** Session expiry, unix seconds */
  e: number;
  v: 1;
}

const enc = new TextEncoder();

function b64url(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64url(s: string): Uint8Array {
  const pad = s.length % 4 === 0 ? '' : '='.repeat(4 - (s.length % 4));
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
    'verify',
  ]);
}

export async function signValue(value: string, secret: string): Promise<string> {
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(value));
  return `${value}.${b64url(new Uint8Array(sig))}`;
}

/** Returns the signed value if the signature is valid, else null. */
export async function verifyValue(signed: string, secret: string): Promise<string | null> {
  const i = signed.lastIndexOf('.');
  if (i <= 0) return null;
  const value = signed.slice(0, i);
  let sig: Uint8Array;
  try {
    sig = fromB64url(signed.slice(i + 1));
  } catch {
    return null;
  }
  const ok = await crypto.subtle.verify('HMAC', await hmacKey(secret), sig as BufferSource, enc.encode(value));
  return ok ? value : null;
}

export async function createSession(codeId: string, expiresAt: number, secret: string): Promise<string> {
  const payload: SessionPayload = { c: codeId, e: expiresAt, v: 1 };
  return signValue(b64url(enc.encode(JSON.stringify(payload))), secret);
}

/** Verifies signature and expiry. Does not check whether the code is still active. */
export async function readSession(token: string | undefined, secret: string | undefined): Promise<SessionPayload | null> {
  if (!token || !secret || token.length > 1024) return null;
  const value = await verifyValue(token, secret);
  if (!value) return null;
  try {
    const p = JSON.parse(new TextDecoder().decode(fromB64url(value))) as SessionPayload;
    if (p.v !== 1 || typeof p.c !== 'string' || typeof p.e !== 'number') return null;
    if (p.e * 1000 <= Date.now()) return null;
    return p;
  } catch {
    return null;
  }
}
