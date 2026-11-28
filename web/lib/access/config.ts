// Job access gate settings. All values come from server-side env vars.
// ACCESS_GATE_ENABLED must be exactly "true" for the gate to run, so merging this
// code without the env vars leaves the site exactly as it is today.

export const ACCESS_COOKIE = 'cwc_access';
export const RATE_COOKIE = 'cwc_access_rl';
export const ACCESS_HEADER = 'x-cwc-access';
export const LOGIN_PATH = '/access';
export const LOGIN_API = '/api/access';

/** Longest a single login lasts, even if the code itself expires later. */
export const MAX_SESSION_SECONDS = 30 * 24 * 60 * 60;

export function gateEnabled(): boolean {
  return process.env.ACCESS_GATE_ENABLED === 'true';
}

/** GATE_HOMEPAGE_PUBLIC=true keeps "/" public and indexable (minimal, no work). */
export function homepagePublic(): boolean {
  return gateEnabled() && process.env.GATE_HOMEPAGE_PUBLIC === 'true';
}

export function cookieSecret(): string | undefined {
  const s = process.env.ACCESS_COOKIE_SECRET;
  return s && s.length >= 32 ? s : undefined;
}

/** Only allow same-site relative paths as a post-login destination. */
export function safeNext(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.startsWith('/')) return '/';
  if (raw.startsWith('//') || raw.startsWith('/\\') || raw.startsWith(LOGIN_PATH) || raw.startsWith(LOGIN_API)) return '/';
  if (/[\u0000-\u001f]/.test(raw)) return '/';
  return raw.slice(0, 512);
}
