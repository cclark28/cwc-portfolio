import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { gateEnabled, safeNext } from '@/lib/access/config';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'charleswclark.com',
  robots: { index: false, follow: false, nocache: true },
};

// Minimal on purpose (Charlie): plain white page, one password field, one "View" button.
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
    <main
      style={{
        position: 'fixed',
        inset: 0,
        background: '#ffffff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        zIndex: 1000,
      }}
    >
      <form method="post" action="/api/access" style={{ display: 'flex', gap: 8, width: '100%', maxWidth: 320 }}>
        <input type="hidden" name="next" value={next} />
        <input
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
          style={{
            flex: 1,
            minWidth: 0,
            height: 40,
            padding: '0 12px',
            fontSize: 16,
            border: `1px solid ${error ? '#dc2626' : '#d4d4d8'}`,
            borderRadius: 6,
            background: '#ffffff',
            color: '#18181b',
            outline: 'none',
          }}
        />
        <button
          type="submit"
          style={{
            height: 40,
            padding: '0 16px',
            fontSize: 15,
            border: '1px solid #18181b',
            borderRadius: 6,
            background: '#18181b',
            color: '#ffffff',
            cursor: 'pointer',
          }}
        >
          View
        </button>
        {error && (
          <span id="access-error" role="alert" className="sr-only">
            {srMessage}
          </span>
        )}
      </form>
    </main>
  );
}
