import { NextResponse, type NextRequest } from 'next/server';
import { ACCESS_COOKIE, LOGIN_PATH, MAX_SESSION_SECONDS, RATE_COOKIE, cookieSecret, gateEnabled, safeNext } from '@/lib/access/config';
import { createSession } from '@/lib/access/session';
import { listUsableCodes, recordLogin } from '@/lib/access/store';
import { normalizeCode, verifyCode } from '@/lib/access/hash';
import { clearIp, clientIp, isLimited, recordFail } from '@/lib/access/rateLimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const secure = process.env.NODE_ENV === 'production' && process.env.ACCESS_INSECURE_COOKIE !== 'true';

function back(req: NextRequest, next: string, error?: 'bad' | 'rate' | 'down') {
  const url = new URL(error ? LOGIN_PATH : next, req.url);
  if (error) {
    url.searchParams.set('e', error);
    if (next !== '/') url.searchParams.set('next', next);
  }
  const res = NextResponse.redirect(url, 303);
  res.headers.set('Cache-Control', 'private, no-store');
  res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return res;
}

export async function POST(req: NextRequest) {
  if (!gateEnabled()) return back(req, '/');
  const secret = cookieSecret();
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return back(req, '/', 'bad');
  }
  const next = safeNext(form.get('next'));
  if (!secret) return back(req, next, 'down');

  const ip = clientIp(req.headers);
  const rateCookie = req.cookies.get(RATE_COOKIE)?.value;
  if (await isLimited(ip, rateCookie, secret)) return back(req, next, 'rate');

  const input = normalizeCode(String(form.get('code') ?? ''));
  let match: { _id: string; expiresAt?: string | null } | null = null;
  if (input.length >= 4) {
    let codes;
    try {
      codes = await listUsableCodes();
    } catch {
      return back(req, next, 'down');
    }
    for (const c of codes) {
      if (await verifyCode(input, c.codeHash)) {
        match = c;
        break;
      }
    }
  }

  if (!match) {
    const fail = await recordFail(ip, rateCookie, secret);
    const res = back(req, next, 'bad');
    res.cookies.set(fail.name, fail.value, { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: fail.maxAge });
    return res;
  }

  clearIp(ip);
  const now = Math.floor(Date.now() / 1000);
  const codeExp = match.expiresAt ? Math.floor(Date.parse(match.expiresAt) / 1000) : Infinity;
  const exp = Math.min(now + MAX_SESSION_SECONDS, codeExp);
  const token = await createSession(match._id, exp, secret);

  try {
    await recordLogin(match._id, next, req.headers.get('user-agent'));
  } catch (err) {
    console.error('[access] could not record login', (err as Error).message);
  }

  const res = back(req, next);
  res.cookies.set(ACCESS_COOKIE, token, { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: exp - now });
  res.cookies.set(RATE_COOKIE, '', { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: 0 });
  return res;
}

export function GET(req: NextRequest) {
  return NextResponse.redirect(new URL(LOGIN_PATH, req.url), 303);
}
