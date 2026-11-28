import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { gateEnabled, safeNext } from '@/lib/access/config';
import './access.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'charleswclark.com',
  robots: { index: false, follow: false, nocache: true },
};

// Locked CWC Design System: Swiss, Helvetica Neue, 403 Mono caption, CTA #FF3300.
export default async function AccessPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; e?: string }>;
}) {
  if (!gateEnabled()) redirect('/');
  const sp = await searchParams;
  const next = safeNext(sp.next);
  const error = sp.e === 'bad' || sp.e === 'rate' || sp.e === 'down';
  const srMessage =
    sp.e === 'rate' ? 'Too many tries. Wait 15 minutes.' : sp.e === 'down' ? 'Try again in a minute.' : sp.e === 'bad' ? 'That code did not work.' : '';

  return (
    <main className="access-page">
      <div className="access-stack">
        {/* Same CLARK wordmark as the site header. Public asset; the proxy allows only this file. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="access-logo"
          src="/clark-logo.svg"
          alt="Clark"
          width={105}
          height={32}
        />
        <p className="access-message">To view work, please enter the password supplied.</p>
        <form method="post" action="/api/access" className="access-form">
          <input type="hidden" name="next" value={next} />
          <input
            className={`access-field${error ? ' is-error' : ''}`}
            type="password"
            name="code"
            required
            autoFocus
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-label="Password"
            aria-invalid={error || undefined}
            aria-describedby={error ? 'access-error' : undefined}
          />
          <button type="submit" className="access-submit">
            View
          </button>
          {error && (
            <span id="access-error" role="alert" className="sr-only">
              {srMessage}
            </span>
          )}
        </form>
      </div>
    </main>
  );
}
