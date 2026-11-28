import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server';
import { ACCESS_COOKIE, ACCESS_HEADER, LOGIN_API, LOGIN_PATH, cookieSecret, gateEnabled, homepagePublic } from '@/lib/access/config';
import { readSession } from '@/lib/access/session';
import { getCodeStatus, recordVisit, statusAllows } from '@/lib/access/store';

// Job access gate. Every page, API route, image (/_next/image) and public file goes
// through here. Only the login page, the login POST, robots.txt and the build's
// static JS/CSS skip the check. With GATE_HOMEPAGE_PUBLIC=true, "/" (minimal, no
// work), sitemap.xml and llms.txt are public too.

const ALWAYS_PUBLIC = new Set([LOGIN_PATH, LOGIN_API, '/robots.txt', '/clark-logo.svg']);
const HOMEPAGE_PUBLIC = new Set(['/', '/sitemap.xml', '/llms.txt', '/llms-full.txt']);

function passThrough(req: NextRequest, authed: boolean, indexable: boolean) {
  const headers = new Headers(req.headers);
  headers.set(ACCESS_HEADER, authed ? '1' : '0'); // always overwrite: never trust a client-sent value
  const res = NextResponse.next({ request: { headers } });
  if (!indexable) res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  if (authed) res.headers.set('Cache-Control', 'private, no-store');
  return res;
}

async function sessionFor(req: NextRequest): Promise<{ id: string } | null> {
  const s = await readSession(req.cookies.get(ACCESS_COOKIE)?.value, cookieSecret());
  if (!s) return null;
  try {
    const status = await getCodeStatus(s.c);
    if (!statusAllows(status)) return null;
  } catch {
    // Sanity unreachable: the signed, unexpired cookie still stands (fail open only
    // for already-issued sessions; new logins still need Sanity).
  }
  return { id: s.c };
}

export async function proxy(req: NextRequest, event: NextFetchEvent) {
  const headers = new Headers(req.headers);
  headers.set(ACCESS_HEADER, '0');
  if (!gateEnabled()) return NextResponse.next({ request: { headers } });

  const { pathname, search } = req.nextUrl;
  const homePublic = homepagePublic();

  if (ALWAYS_PUBLIC.has(pathname)) {
    return passThrough(req, false, pathname === '/robots.txt');
  }

  const session = await sessionFor(req);

  if (homePublic && HOMEPAGE_PUBLIC.has(pathname)) {
    return passThrough(req, Boolean(session), !session);
  }

  if (!session) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return new NextResponse(null, { status: 401, headers: { 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' } });
    }
    const url = new URL(LOGIN_PATH, req.url);
    const next = pathname + search;
    if (next !== '/') url.searchParams.set('next', next);
    const res = NextResponse.redirect(url, 307);
    res.headers.set('X-Robots-Tag', 'noindex, nofollow');
    res.headers.set('Cache-Control', 'private, no-store');
    if (req.cookies.has(ACCESS_COOKIE)) res.cookies.delete(ACCESS_COOKIE);
    return res;
  }

  // Page navigations (not images/assets) refresh lastUsedAt, throttled.
  const accept = req.headers.get('accept') || '';
  if (req.method === 'GET' && accept.includes('text/html') && !pathname.startsWith('/_next/')) {
    event.waitUntil(recordVisit(session.id, pathname, req.headers.get('user-agent')).catch(() => {}));
  }
  return passThrough(req, true, false);
}

export const config = {
  matcher: [
    // Everything except the build's static chunks, favicon/icon, and the login logo.
    // /clark-logo.svg is the only public brand asset; other public/ files stay gated.
    '/((?!_next/static|favicon.ico|icon.svg|clark-logo.svg).*)',
  ],
};
