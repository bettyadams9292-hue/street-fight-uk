// The /play gate (Vercel Routing Middleware, runs before the game's page is sent). Off unless the owner sets
// GAME_GATE_ENABLED=true in Vercel. On, the game's page goes only to an account with access: the website keeps the
// visitor's session in the hg_session cookie, and the database's own has_game_access() checks it. Everyone else is
// sent to log in or to the store. Only the page is gated; the models, sounds and scripts it loads are public files.
// docs/PLATFORM.md, The game and your account.

export const config = { matcher: ['/play', '/play/', '/play/index.html'] };

const cookie = (header, name) => {
  for (const part of (header ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return '';
};

export default async function middleware(request) {
  if (process.env.GAME_GATE_ENABLED !== 'true') return;
  const url = new URL(request.url);
  const to = (path) => Response.redirect(new URL(path, url), 307);
  const token = cookie(request.headers.get('cookie'), 'hg_session');
  if (!token) return to('/login?next=%2Fplay');
  const base = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) return; // Not set up: never lock people out over our own missing settings.
  try {
    const res = await fetch(`${base}/rest/v1/rpc/has_game_access`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    });
    if (res.status === 401) return to('/login?next=%2Fplay');
    if (!res.ok) return; // The database is down: let the game load rather than shut everyone out.
    if ((await res.json()) !== true) return to('/store?need=game');
  } catch {
    return;
  }
}
