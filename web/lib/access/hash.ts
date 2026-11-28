import { scrypt, timingSafeEqual } from 'node:crypto';

// Hash format (shared with scripts/add-access-code.mjs):
//   scrypt$<N>$<r>$<p>$<salt base64>$<hash base64>

export function normalizeCode(input: string): string {
  return input.trim().toLowerCase().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 64);
}

function scryptAsync(pw: string, salt: Buffer, keylen: number, N: number, r: number, p: number): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(pw, salt, keylen, { N, r, p, maxmem: 64 * 1024 * 1024 }, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

export async function verifyCode(input: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const [N, r, p] = parts.slice(1, 4).map(Number);
  if (![N, r, p].every(Number.isInteger) || N > 1 << 17) return false;
  const salt = Buffer.from(parts[4], 'base64');
  const expected = Buffer.from(parts[5], 'base64');
  const actual = await scryptAsync(normalizeCode(input), salt, expected.length, N, r, p);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
