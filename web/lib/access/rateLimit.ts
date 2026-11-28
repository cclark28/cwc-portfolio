import { RATE_COOKIE } from './config';
import { signValue, verifyValue } from './session';

// 5 failed attempts per 15 minutes.
// Layer 1: per-IP counter in this server instance's memory.
// Layer 2: a signed cookie counter (stops a normal browser hammering across instances).
// Limitation: no shared store (no KV on this project), so a determined attacker who
// drops cookies and lands on many instances gets more tries. See ACCESS-GATE.md.

export const MAX_FAILS = 5;
export const WINDOW_MS = 15 * 60_000;

const byIp = new Map<string, { count: number; resetAt: number }>();

export function clientIp(h: Headers): string {
  return (h.get('x-real-ip') || h.get('x-forwarded-for')?.split(',')[0] || 'unknown').trim();
}

function ipEntry(ip: string) {
  const now = Date.now();
  let e = byIp.get(ip);
  if (!e || e.resetAt <= now) {
    e = { count: 0, resetAt: now + WINDOW_MS };
    byIp.set(ip, e);
  }
  if (byIp.size > 5000) {
    for (const [k, v] of byIp) if (v.resetAt <= now) byIp.delete(k);
  }
  return e;
}

async function cookieEntry(raw: string | undefined, secret: string) {
  const now = Date.now();
  if (raw) {
    const v = await verifyValue(raw, secret);
    if (v) {
      const [count, resetAt] = v.split(':').map(Number);
      if (Number.isFinite(count) && Number.isFinite(resetAt) && resetAt > now) return { count, resetAt };
    }
  }
  return { count: 0, resetAt: now + WINDOW_MS };
}

export async function isLimited(ip: string, cookie: string | undefined, secret: string): Promise<boolean> {
  const c = await cookieEntry(cookie, secret);
  return ipEntry(ip).count >= MAX_FAILS || c.count >= MAX_FAILS;
}

/** Records a failure. Returns the new signed cookie value and max-age. */
export async function recordFail(ip: string, cookie: string | undefined, secret: string) {
  ipEntry(ip).count += 1;
  const c = await cookieEntry(cookie, secret);
  c.count += 1;
  return {
    name: RATE_COOKIE,
    value: await signValue(`${c.count}:${c.resetAt}`, secret),
    maxAge: Math.max(1, Math.ceil((c.resetAt - Date.now()) / 1000)),
  };
}

export function clearIp(ip: string) {
  byIp.delete(ip);
}
