# Job access gate (charleswclark.com)

Only people with a per-job access code can see the work. Built on `preview/job-password-gate`.

## How it works

- **`proxy.ts`** (Next 16 Proxy, formerly middleware) runs on every request except `/_next/static/*`, `favicon.ico`, `icon.svg`.
  - Always public: `/access` (login page), `/api/access` (login POST), `/robots.txt`, `/clark-logo.svg` (the header wordmark only; no other assets).
  - With `GATE_HOMEPAGE_PUBLIC=true`, also public: `/` (minimal: name, title, email, no work or image URLs), `/sitemap.xml` (homepage only), `/llms.txt`, `/llms-full.txt`.
  - Everything else (pages, `/_next/image`, public files, APIs) without a valid session: `307` to `/access?next=<original path>`. Old resume links land on the login page, never a 404. Non-GET requests get `401`.
  - Every gated or login response sends `X-Robots-Tag: noindex, nofollow`.
  - Sets `x-cwc-access: 1|0` on the request for server components (always overwritten, never trusted from the client).
- **Login page** `/access`: plain white page, one password field, one "View" button. Plain HTML form, works without JavaScript. Wrong code = red border.
- **Login POST** `/api/access`: normalizes input (trim, lowercase), checks it with scrypt against every active, unexpired code, sets the session cookie, records `lastUsedAt`, `useCount` and one `accessLog` row (time, path, coarse browser/OS). Returns `303` to `next` (relative paths only, no open redirects).
- **Session cookie** `cwc_access`: `base64url(JSON {c: codeId, e: expiry, v: 1})` + HMAC-SHA256 with `ACCESS_COOKIE_SECRET` (Web Crypto). `HttpOnly; Secure; SameSite=Lax; Path=/`. It expires when the code expires, or after 30 days, whichever is first. The proxy also re-checks that the code is still active and unexpired (cached 60 s per instance), so deactivating a code ends its sessions within about 1 minute. Returning visitors update `lastUsedAt` and log a `visit` row at most every 30 minutes per instance.
- **Rate limit**: 5 failed tries per 15 minutes, counted per IP in instance memory and in a signed `cwc_access_rl` cookie. There is no shared KV on this project, so a determined attacker who drops cookies and hits several instances gets more tries. Codes come from 1,295 EFF words × 1,295 × 90 numbers (~151 million combinations). For production, also add a Vercel Firewall rate-limit rule on `POST /api/access`.
- **Storage (shared password)**: the scrypt hash lives in the Vercel env var `ACCESS_SHARED_PASSWORD_HASH` (type Sensitive). Never the plaintext. Optional per-job codes can still be added with `scripts/add-access-code.mjs` or `ACCESS_CODES_JSON`.
- **Usage log**: if `ACCESS_SANITY_TOKEN` (or `SANITY_API_TOKEN`) can write, logins and visits update `lastUsedAt`, `useCount` and `accessLog` on a private `accessCodes.*` Sanity doc. If no token is set, login still works and the log is skipped silently.
- **Toggle**: `GATE_HOMEPAGE_PUBLIC=true` keeps `/` public and indexable. `robots.txt` = `Allow: /$`, `Disallow: /`, and the sitemap lists only the homepage. `false` (default) locks everything: `robots.txt` = `Disallow: /`.
- **Off switch**: if `ACCESS_GATE_ENABLED` is not exactly `true`, nothing changes (site, robots and sitemap behave as before). Merging this code without the env vars is a no-op.
- The old per-item `PasswordGateModal` (`settings.sitePassword` / `passwordEnabled`) is untouched and still works inside the gate.

## Env vars (Vercel, server-only; never commit values)

| Var | Value |
|---|---|
| `ACCESS_GATE_ENABLED` | `true` to turn the gate on |
| `GATE_HOMEPAGE_PUBLIC` | `true` / `false` (default `false`) |
| `ACCESS_COOKIE_SECRET` | 64 random hex chars (`openssl rand -hex 32`), Sensitive |
| `ACCESS_SHARED_PASSWORD_HASH` | Sensitive. scrypt hash of the shared site password, from `scripts/hash-password.mjs`. No expiry. |
| `ACCESS_CODES_JSON` | Optional, Sensitive. JSON array of extra per-job code docs (hash only). |
| `ACCESS_SANITY_TOKEN` | Optional, Sensitive. If unset, usage logging is skipped silently. `SANITY_API_TOKEN` is used if this one is missing. |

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

## Change the shared password

1. On a machine that has this repo: `cd web && node scripts/hash-password.mjs` (type the new password; it is hidden). Or `printf '%s' "$PASSWORD" | node scripts/hash-password.mjs --stdin`.
2. Copy the printed `scrypt$…` hash only. Do not put the password or the hash in the Brain, in git, or in chat if you can avoid it.
3. Vercel → cwc-portfolio → Settings → Environment Variables → `ACCESS_SHARED_PASSWORD_HASH`. Edit the value (type Sensitive). Scope it to Preview (and Production only when Charlie says go).
4. Redeploy the preview (or production) so the new hash is picked up.
5. Optional: also rotate `ACCESS_COOKIE_SECRET` (`openssl rand -hex 32`) on the same scope and redeploy — that logs everyone out, including people who already had a session.

The next visitor types the new password on `/access` and hits View.
