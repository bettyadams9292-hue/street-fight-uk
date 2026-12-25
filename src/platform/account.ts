/**
 * The game and your Hard Graft account (platform stage 6, docs/PLATFORM.md, The game and your account).
 *
 * The website and the game share one address (the site at /, the game at /play), so the site's login is already in
 * this browser's storage. At start-up the game asks /api/game/session whether that account may play. The answer
 * only matters while the gate is on (by default it asks for a signed-in account; GAME_PAYWALL in Vercel adds a licence); with it off, or with no
 * server at all (`npm run dev`, a copy of the repo), the game starts as it always has. The real lock is the
 * server's /play gate (middleware.js); this check is the friendly half, saying why and where to go.
 *
 * Also the game's way to the wallet: `wallet()` reads cash and lives, `spend()` takes some away (never adds; each
 * with its own key, so a retry is never charged twice). Nothing in the game calls them yet: cash and lives in play
 * are the save's own until online saves exist.
 */

/** The site keeps its login under this key (website/src/lib/store.ts PREFIX + 'auth'). */
export const SITE_SESSION_KEY = 'hg.site.auth';

export type Verdict = 'play' | 'sign_in' | 'buy' | 'restricted';

export interface SessionAnswer {
  gate: boolean;
  signedIn: boolean;
  verdict: Verdict;
  userId?: string;
  owns?: boolean;
  status?: string;
}

/** The site's access token, if it's logged in here and the token hasn't run out. */
export function siteToken(storage: Pick<Storage, 'getItem'> | null, now = Date.now()): string | null {
  try {
    const raw = storage?.getItem(SITE_SESSION_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as { access_token?: unknown; expires_at?: unknown };
    if (typeof s.access_token !== 'string' || !s.access_token) return null;
    if (typeof s.expires_at === 'number' && s.expires_at * 1000 <= now) return null;
    return s.access_token;
  } catch {
    return null;
  }
}

/** What to do with the server's answer. Anything unclear lets the game start: the server's gate is the lock. */
export function bootVerdict(answer: unknown): Verdict {
  if (!answer || typeof answer !== 'object') return 'play';
  const a = answer as Partial<SessionAnswer>;
  if (a.gate !== true) return 'play';
  return a.verdict === 'sign_in' || a.verdict === 'buy' || a.verdict === 'restricted' ? a.verdict : 'play';
}

/** What the player is told, and where the buttons go, for each way of being turned away. */
export function gateMessage(v: Exclude<Verdict, 'play'>): { title: string; text: string; actions: [string, string][] } {
  switch (v) {
    case 'sign_in':
      return { title: 'Log in to play', text: 'The original Hard Graft is free, and you play it on your Hard Graft account. Log in, or make one free.', actions: [['Log in', '/login?next=%2Fplay'], ['Sign up', '/signup']] };
    case 'buy':
      return { title: 'Get the game to play', text: 'This account doesn\u2019t have Hard Graft yet. Get it from the store, or activate a licence code if you have one.', actions: [['Go to the store', '/store?need=game'], ['Activate a licence', '/activate']] };
    case 'restricted':
      return { title: 'Your account is suspended', text: 'While it\u2019s suspended the game is locked. If you think this is a mistake, contact the team on the forum.', actions: [['Your account', '/account'], ['Community', '/community']] };
  }
}

async function call(path: string, init: RequestInit = {}, timeout = 4000): Promise<Response> {
  const token = siteToken(globalThis.localStorage ?? null);
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  try {
    return await fetch(path, { ...init, signal: ctl.signal, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(init.headers as Record<string, string> | undefined) } });
  } finally {
    clearTimeout(t);
  }
}

/** Asks the server who's playing. Never throws: no answer is `play`. */
export async function checkAccount(): Promise<{ verdict: Verdict; answer: SessionAnswer | null }> {
  try {
    const res = await call('/api/game/session');
    if (!res.ok || !(res.headers.get('content-type') ?? '').includes('json')) return { verdict: 'play', answer: null };
    const answer = (await res.json()) as SessionAnswer;
    return { verdict: bootVerdict(answer), answer };
  } catch {
    return { verdict: 'play', answer: null };
  }
}

export async function wallet(): Promise<{ cash: number; lives: number } | null> {
  try {
    const res = await call('/api/game/wallet');
    return res.ok ? ((await res.json()) as { cash: number; lives: number }) : null;
  } catch {
    return null;
  }
}

/** Takes cash or lives from the wallet. `key` is the game's own id for this spend (8 to 80 letters, numbers, . _ : -). */
export async function spend(currency: 'cash' | 'lives', amount: number, reason: string, key: string): Promise<{ ok: true; balance: number } | { ok: false; error: string }> {
  try {
    const res = await call('/api/game/transaction', { method: 'POST', body: JSON.stringify({ currency, amount: -Math.abs(Math.trunc(amount)), reason, key }), headers: { 'Content-Type': 'application/json' } }, 8000);
    const body = (await res.json().catch(() => ({}))) as { balance?: number; error?: string };
    return res.ok && typeof body.balance === 'number' ? { ok: true, balance: body.balance } : { ok: false, error: body.error ?? `http_${res.status}` };
  } catch {
    return { ok: false, error: 'network' };
  }
}

/** The turned-away screen, drawn in the loading screen's place (index.html's .hg-load). */
export function showGate(boot: HTMLElement | null, v: Exclude<Verdict, 'play'>): void {
  const m = gateMessage(v);
  const panel = document.createElement('div');
  panel.className = 'hg-gate';
  panel.setAttribute('role', 'alert');
  const h = document.createElement('h1');
  h.textContent = m.title;
  const p = document.createElement('p');
  p.textContent = m.text;
  const row = document.createElement('div');
  row.className = 'hg-gate-acts';
  m.actions.forEach(([label, href], i) => {
    const a = document.createElement('a');
    a.href = href;
    a.textContent = label;
    a.className = i === 0 ? 'hg-gate-btn main' : 'hg-gate-btn';
    row.append(a);
  });
  panel.append(h, p, row);
  if (boot) {
    boot.querySelector('.hg-load-meter')?.remove();
    boot.setAttribute('role', 'region');
    boot.setAttribute('aria-label', m.title);
    boot.append(panel);
  } else {
    document.body.append(panel);
  }
  (row.firstElementChild as HTMLElement | null)?.focus();
}
