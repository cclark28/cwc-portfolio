// Public homepage while the job access gate is on and GATE_HOMEPAGE_PUBLIC=true.
// Name, title, email only. No work, no image URLs. Everything else needs a job code.

export default function PublicHome({ contactEmail }: { contactEmail?: string }) {
  return (
    <main
      id="main-content"
      style={{
        minHeight: 'var(--app-height, 100vh)',
        background: '#ffffff',
        color: '#18181b',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'max(24px, env(safe-area-inset-top)) 24px max(24px, env(safe-area-inset-bottom))',
      }}
    >
      <div style={{ maxWidth: 520 }}>
        <h1 style={{ fontSize: 28, fontWeight: 600, margin: 0, letterSpacing: '-0.01em' }}>Charlie Clark</h1>
        <p style={{ fontSize: 16, margin: '8px 0 0', color: '#58565d' }}>
          Senior creative designer and comic book artist.
        </p>
        {contactEmail && (
          <p style={{ fontSize: 16, margin: '16px 0 0' }}>
            <a href={`mailto:${contactEmail}`} style={{ color: '#18181b' }}>
              {contactEmail}
            </a>
          </p>
        )}
        <p style={{ fontSize: 14, margin: '24px 0 0' }}>
          <a href="/access" style={{ color: '#58565d' }}>
            View work
          </a>
        </p>
      </div>
    </main>
  );
}
