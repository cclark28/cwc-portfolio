# Job access gate (charleswclark.com)

Only people with a per-job access code can see the work. Built on `preview/job-password-gate`.

## How it works

- **`proxy.ts`** (Next 16 Proxy, formerly middleware) runs on every request except `/_next/static/*`, `favicon.ico`, `icon.svg`.
  - Always public: `/access` (login page), `/api/access` (login POST), `/robots.txt`.
  - With `GATE_HOMEPAGE_PUBLIC=true`, also public: `/` (minimal: name, title, email, no work or image URLs), `/sitemap.xml` (homepage only), `/llms.txt`, `/llms-full.txt`.
  - Everything else (pages, `/_next/image`, public files, APIs) without a valid session: `307` to `/access?next=<original path>`. Old resume links land on the login page, never a 404. Non-GET requests get `401`.
  - Every gated or login response sends `X-Robots-Tag: noindex, nofollow`.
  - Sets `x-cwc-access: 1|0` on the request for server components (always overwritten, never trusted from the client).
- **Login page** `/access`: plain white page, one password field, one "View" button. Plain HTML form, works without JavaScript. Wrong code = red border.
- **Login POST** `/api/access`: normalizes input (trim, lowercase), checks it with scrypt against every active, unexpired code, sets the session cookie, records `lastUsedAt`, `useCount` and one `accessLog` row (time, path, coarse browser/OS). Returns `303` to `next` (relative paths only, no open redirects).
- **Session cookie** `cwc_access`: `base64url(JSON {c: codeId, e: expiry, v: 1})` + HMAC-SHA256 with `ACCESS_COOKIE_SECRET` (Web Crypto). `HttpOnly; Secure; SameSite=Lax; Path=/`. It expires when the code expires, or after 30 days, whichever is first. The proxy also re-checks that the code is still active and unexpired (cached 60 s per instance), so deactivating a code ends its sessions within about 1 minute. Returning visitors update `lastUsedAt` and log a `visit` row at most every 30 minutes per instance.
- **Rate limit**: 5 failed tries per 15 minutes, counted per IP in instance memory and in a signed `cwc_access_rl` cookie. There is no shared KV on this project, so a determined attacker who drops cookies and hits several instances gets more tries. Codes come from 1,295 EFF words × 1,295 × 90 numbers (~151 million combinations). For production, also add a Vercel Firewall rate-limit rule on `POST /api/access`.
- **Storage**: Sanity project `smatdclo`, dataset `site`, `_type: "accessCode"`, `_id: "accessCodes.<uuid>"`. The dataset is public-read, but Sanity never serves dotted ("path") ids to unauthenticated requests, and the public site queries never ask for `accessCode`. Only `codeHash` (`scrypt$16384$8$1$salt$hash`) is stored, never the plaintext.
  Fields: `label`, `jobTitle`, `codeHash`, `active`, `createdAt`, `expiresAt` (null = never), `lastUsedAt`, `useCount`, `accessLog[]`.
- **Toggle**: `GATE_HOMEPAGE_PUBLIC=true` keeps `/` public and indexable. `robots.txt` = `Allow: /$`, `Disallow: /`, and the sitemap lists only the homepage. `false` (default) locks everything: `robots.txt` = `Disallow: /`.
- **Off switch**: if `ACCESS_GATE_ENABLED` is not exactly `true`, nothing changes (site, robots and sitemap behave as before). Merging this code without the env vars is a no-op.
- The old per-item `PasswordGateModal` (`settings.sitePassword` / `passwordEnabled`) is untouched and still works inside the gate.

## Env vars (Vercel, server-only; never commit values)

| Var | Value |
|---|---|
| `ACCESS_GATE_ENABLED` | `true` to turn the gate on |
| `GATE_HOMEPAGE_PUBLIC` | `true` / `false` (default `false`) |
| `ACCESS_COOKIE_SECRET` | 64 random hex chars (`openssl rand -hex 32`), Sensitive |
| `ACCESS_CODES_JSON` | Optional, Sensitive. JSON array of code docs (hash only) from `add-access-code.mjs --emit-json`. Bootstrap for codes made without a Sanity write token. The first login creates a matching Sanity doc for the log, if the token can write. A Sanity doc with the same id wins, so `active: false` there turns it off. |
| `ACCESS_SANITY_TOKEN` | Optional. Sanity **Editor** token, Sensitive. If unset, `SANITY_API_TOKEN` is used. Read access is enough to log in; write access is needed for `lastUsedAt`, `useCount` and `accessLog`. |

## Add a code for a new job (CWC devops)

```bash
cd web
SANITY_WRITE_TOKEN=<editor token> node scripts/add-access-code.mjs --label "Acme Corp" --job "Senior Designer" --days 60
```

This prints the code once (for example `maple-tusk-42`) and stores only its hash. Hand it to the application:
`Portfolio: charleswclark.com (access code: maple-tusk-42)`.

- List: `node scripts/add-access-code.mjs --list` (label, expiry, last used, uses; no hashes)
- Turn off: `node scripts/add-access-code.mjs --deactivate accessCodes.<id>` (`--activate` to undo)
- `--days 0` = never expires. `--out FILE` writes the code to a chmod-600 file instead of stdout.
