// Private storage for access codes in Sanity.
//
// The `site` dataset is public-read, but Sanity never serves documents whose _id
// contains a dot (a "path" id) to unauthenticated requests. Every access code is
// stored as `accessCodes.<uuid>`, so the public CDN/API cannot list or read it.
// The frontend's public queries never ask for _type "accessCode" either.
// Only server code with a token (ACCESS_SANITY_TOKEN or SANITY_API_TOKEN) reads it.

export interface AccessCodeDoc {
  _id: string;
  label?: string;
  jobTitle?: string;
  codeHash: string;
  active?: boolean;
  expiresAt?: string | null;
}

export interface AccessCodeStatus {
  active: boolean;
  expiresAt: number | null; // ms
}

const ID_PREFIX = 'accessCodes.';
const API_VERSION = 'v2024-08-01';

function cfg() {
  const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;
  const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET;
  const token = process.env.ACCESS_SANITY_TOKEN || process.env.SANITY_API_TOKEN;
  // SANITY_API_HOST is only for local tests against a mock; production uses Sanity.
  const host = process.env.SANITY_API_HOST || (projectId ? `https://${projectId}.api.sanity.io` : '');
  if (!projectId || !dataset || !token || !host) return null;
  return { dataset, token, host };
}

export function storeConfigured(): boolean {
  return cfg() !== null;
}

// Optional bootstrap list in a server env var (ACCESS_CODES_JSON): a JSON array of
// {_id: "accessCodes.<uuid>", label, jobTitle, codeHash, active, createdAt, expiresAt}.
// Hashes only. Used when no Sanity write token is at hand to create the doc; the
// first login creates a matching Sanity doc (if the token can write) for the log.
// A Sanity doc with the same _id always wins (e.g. active=false deactivates it).
export const SHARED_CODE_ID = 'accessCodes.shared';

function envCodes(): (AccessCodeDoc & { createdAt?: string })[] {
  const out: (AccessCodeDoc & { createdAt?: string })[] = [];
  const shared = process.env.ACCESS_SHARED_PASSWORD_HASH;
  if (shared && shared.startsWith('scrypt$')) {
    out.push({
      _id: SHARED_CODE_ID,
      label: 'Shared password',
      codeHash: shared,
      active: true,
      expiresAt: null,
    });
  }
  const raw = process.env.ACCESS_CODES_JSON;
  if (!raw) return out;
  try {
    const list = JSON.parse(raw);
    if (Array.isArray(list)) {
      for (const d of list) {
        if (d && typeof d._id === 'string' && d._id.startsWith(ID_PREFIX) && typeof d.codeHash === 'string') {
          out.push(d);
        }
      }
    }
  } catch {
    // ignore malformed JSON
  }
  return out;
}

async function query<T>(groq: string, params: Record<string, unknown> = {}): Promise<T> {
  const c = cfg();
  if (!c) throw new Error('access store not configured');
  const url = new URL(`${c.host}/${API_VERSION}/data/query/${c.dataset}`);
  url.searchParams.set('query', groq);
  url.searchParams.set('perspective', 'raw');
  for (const [k, v] of Object.entries(params)) url.searchParams.set(`$${k}`, JSON.stringify(v));
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${c.token}` },
    cache: 'no-store',
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) throw new Error(`access store query failed: ${res.status}`);
  return ((await res.json()) as { result: T }).result;
}

async function mutate(mutations: unknown[]): Promise<void> {
  const c = cfg();
  if (!c) throw new Error('access store not configured');
  const res = await fetch(`${c.host}/${API_VERSION}/data/mutate/${c.dataset}?returnIds=false`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${c.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ mutations }),
    cache: 'no-store',
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) throw new Error(`access store write failed: ${res.status}`);
}

function expiryMs(e: string | null | undefined): number | null {
  if (!e) return null;
  const t = Date.parse(e);
  return Number.isFinite(t) ? t : null;
}

/** Active, unexpired codes with their hashes. Server-only; never send to the browser. */
export async function listUsableCodes(): Promise<AccessCodeDoc[]> {
  const env = envCodes();
  let docs: AccessCodeDoc[] = [];
  let off = new Set<string>();
  try {
    docs = await query<AccessCodeDoc[]>(
      `*[_type == "accessCode" && _id in path("accessCodes.*") && active == true && defined(codeHash)]{_id, label, jobTitle, codeHash, active, expiresAt}`,
    );
    if (env.length) {
      const ids = env.map((d) => d._id);
      off = new Set(await query<string[]>(`*[_type == "accessCode" && _id in $ids && active != true]._id`, { ids }));
    }
  } catch {
    // Sanity token optional: env hashes are enough to log in.
  }
  const have = new Set(docs.map((d) => d._id));
  const merged = [...(docs || []), ...env.filter((d) => d.active === true && !have.has(d._id) && !off.has(d._id))];
  const now = Date.now();
  return merged.filter((d) => {
    const e = expiryMs(d.expiresAt);
    return d._id.startsWith(ID_PREFIX) && typeof d.codeHash === 'string' && (e === null || e > now);
  });
}

// Small per-instance cache so the proxy does not hit Sanity on every asset request.
const statusCache = new Map<string, { at: number; status: AccessCodeStatus | null }>();
const STATUS_TTL_MS = 60_000;

export async function getCodeStatus(id: string): Promise<AccessCodeStatus | null> {
  const hit = statusCache.get(id);
  if (hit && Date.now() - hit.at < STATUS_TTL_MS) return hit.status;
  let doc: { active?: boolean; expiresAt?: string | null } | null = null;
  const fromEnv = envCodes().find((d) => d._id === id) || null;
  try {
    doc = await query<{ active?: boolean; expiresAt?: string | null } | null>(
      `*[_type == "accessCode" && _id == $id][0]{active, expiresAt}`,
      { id },
    );
  } catch {
    // Sanity token optional.
  }
  doc = doc || fromEnv;
  const status = doc ? { active: doc.active === true, expiresAt: expiryMs(doc.expiresAt) } : null;
  statusCache.set(id, { at: Date.now(), status });
  if (statusCache.size > 500) statusCache.clear();
  return status;
}

export function statusAllows(status: AccessCodeStatus | null): boolean {
  if (!status || !status.active) return false;
  return status.expiresAt === null || status.expiresAt > Date.now();
}

function coarseUA(ua: string | null): string {
  if (!ua) return 'unknown';
  const os = /iphone|ipad/i.test(ua) ? 'iOS' : /android/i.test(ua) ? 'Android' : /mac os/i.test(ua) ? 'macOS' : /windows/i.test(ua) ? 'Windows' : /linux/i.test(ua) ? 'Linux' : 'other';
  const br = /edg\//i.test(ua) ? 'Edge' : /chrome\//i.test(ua) ? 'Chrome' : /firefox\//i.test(ua) ? 'Firefox' : /safari\//i.test(ua) ? 'Safari' : /bot|crawl|spider/i.test(ua) ? 'bot' : 'other';
  return `${br} on ${os}`;
}

function key(): string {
  return crypto.randomUUID().replace(/-/g, '').slice(0, 12);
}

/** Login: bump lastUsedAt/useCount and append one log row. Best effort. */
export async function recordLogin(id: string, path: string, ua: string | null): Promise<void> {
  if (!cfg()) return;
  const at = new Date().toISOString();
  const env = envCodes().find((d) => d._id === id);
  try {
  await mutate([
    // Env-bootstrapped code: make sure a Sanity doc exists to hold the log (no hash copied).
    ...(env
      ? [{
          createIfNotExists: {
            _id: id,
            _type: 'accessCode',
            label: env.label,
            jobTitle: env.jobTitle,
            active: true,
            createdAt: env.createdAt || at,
            expiresAt: env.expiresAt ?? null,
            source: 'env',
            useCount: 0,
            accessLog: [],
          },
        }]
      : []),
    {
      patch: {
        id,
        setIfMissing: { useCount: 0, accessLog: [] },
        set: { lastUsedAt: at },
        inc: { useCount: 1 },
        insert: { after: 'accessLog[-1]', items: [{ _key: key(), at, event: 'login', path, ua: coarseUA(ua) }] },
      },
    },
  ]);
  } catch {
    // Usage log is optional.
  }
}

// Throttle page-view pings to one per code per 30 minutes per instance.
const seen = new Map<string, number>();
const SEEN_EVERY_MS = 30 * 60_000;

/** Returning visit with an existing session: update lastSeenAt and log the page. Best effort. */
export async function recordVisit(id: string, path: string, ua: string | null): Promise<void> {
  if (!cfg()) return;
  const last = seen.get(id) || 0;
  if (Date.now() - last < SEEN_EVERY_MS) return;
  seen.set(id, Date.now());
  const at = new Date().toISOString();
  try {
    await mutate([
      {
        patch: {
          id,
          setIfMissing: { accessLog: [] },
          set: { lastUsedAt: at },
          insert: { after: 'accessLog[-1]', items: [{ _key: key(), at, event: 'visit', path, ua: coarseUA(ua) }] },
        },
      },
    ]);
  } catch {
    // Usage log is optional.
  }
}
