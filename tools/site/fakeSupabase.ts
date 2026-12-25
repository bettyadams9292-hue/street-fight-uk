/**
 * A stand-in for the Supabase project, for the website checks only: enough of the auth, REST and RPC answers for
 * Your account, Activate and the forum to draw as they do for a signed-in member who doesn't own the game yet.
 * Every request to another host (YouTube, fonts, Supabase itself) is answered here, so a check never depends on
 * the network and a console error always means the site's own code.
 */
import type { Page } from '@playwright/test';

export const ME = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
export const THREAD = '33333333-3333-4333-8333-333333333333';

const cards = [
  { id: ME, username: 'TannerTerry', role: 'member', created_at: '2026-12-01T10:00:00Z' },
  { id: OTHER, username: 'BevO', role: 'member', created_at: '2026-12-02T10:00:00Z' },
];
const threads = [
  { id: THREAD, category_id: 'gameplay', author_id: OTHER, title: 'Best style for the Gaffer?', pinned: false, locked: false, removed: false, created_at: '2026-12-20T09:00:00Z', last_post_at: '2026-12-20T09:30:00Z', reply_count: 1 },
];
const posts = [
  { id: 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001', thread_id: THREAD, author_id: OTHER, created_at: '2026-12-20T09:00:00Z', edited_at: null, deleted: false, removed: false, body: 'Boxing or **Muay Thai**? He keeps catching me with that _hook_.' },
  { id: 'aaaaaaaa-aaaa-4aaa-8aaa-000000000002', thread_id: THREAD, author_id: ME, created_at: '2026-12-20T09:30:00Z', edited_at: null, deleted: false, removed: false, body: 'Muay Thai. Check his hook and knee him.' },
];

function rest(table: string, query: string): unknown[] {
  const p = new URLSearchParams(query);
  const inList = (k: string) => (p.get(k) ?? '').replace(/^in\.\(|\)$/g, '').split(',');
  if (table === 'forum_threads') {
    let rows = threads;
    if (p.get('category_id')) rows = rows.filter((t) => t.category_id === p.get('category_id')!.slice(3));
    if (p.get('id')) rows = rows.filter((t) => t.id === p.get('id')!.slice(3));
    return rows;
  }
  if (table === 'forum_post_view') return posts.filter((x) => inList('thread_id').includes(x.thread_id));
  if (table === 'profile_cards') {
    const ids = p.get('id')?.startsWith('in.') ? inList('id') : [p.get('id')?.slice(3)];
    return cards.filter((c) => ids.includes(c.id));
  }
  return [];
}

/** A made-up day, week or month for the control centre's Traffic page, with the same shape admin_traffic gives. */
function traffic(range: string): unknown {
  const n = range === '7d' ? 7 : range === '30d' ? 30 : 24;
  const step = range === '24h' ? 3_600_000 : 86_400_000;
  const end = Date.parse('2026-12-24T18:00:00Z');
  const series = Array.from({ length: n }, (_, i) => {
    const visits = [3, 1, 0, 0, 2, 6, 11, 18, 14, 22, 31, 27][i % 12];
    return { at: new Date(end - (n - 1 - i) * step).toISOString(), visits, views: visits * 3, games: Math.floor(visits / 3) };
  });
  const sum = (k: 'visits' | 'views' | 'games') => series.reduce((a, s) => a + s[k], 0);
  return {
    range, since: series[0].at, counting_since: '2026-10-01T09:00:00Z', comparable: true,
    now: { site: 5, game: 3, members: 4 }, now_pages: [{ name: '/play', n: 3 }, { name: '/', n: 3 }, { name: '/community/t/' + THREAD, n: 2 }],
    visits: sum('visits'), visits_before: 200, views: sum('views'), views_before: 900, games: sum('games'), games_before: 0, series,
    pages: [{ name: '/', n: 240 }, { name: '/news/hard-graft-is-going-3d', n: 96 }, { name: '/music/playlist/calilabs-fm', n: 41 }, { name: '/not-found', n: 2 }],
    sources: [{ name: null, n: 130 }, { name: 'google.com', n: 64 }, { name: 'a-very-long-site-name-that-goes-on.example.co.uk', n: 3 }],
    devices: [{ name: 'phone', n: 150 }, { name: 'computer', n: 90 }, { name: 'tablet', n: 8 }],
  };
}

/** What an admin gets on top of a member's answers. */
function adminRpc(fn: string, args: Record<string, string>): unknown {
  if (fn === 'is_admin') return true;
  if (fn === 'admin_traffic') return traffic(args.p_range);
  if (fn === 'admin_overview') return {
    users: 128, verified: 101, active: 127, suspended: 1, licensed: 12, unlicensed: 116, licences_available: 40, licences_reserved: 0, licences_redeemed: 12, licences_revoked: 0,
    licences_paid: 0, licences_complimentary: 50, licences_test: 2, cash_in_circulation: 5400, lives_in_circulation: 60, payments_enabled: false,
    recent_users: [{ id: OTHER, username: 'BevO', created_at: '2026-12-02T10:00:00Z' }], recent_orders: [], recent_redemptions: [], recent_wallet: [],
  };
  return undefined;
}

function rpc(fn: string, args: Record<string, string> = {}): { status: number; body: unknown } {
  // A member posting (a suggestion from a news article, or a new thread): kept for the rest of the page's life.
  if (fn === 'forum_create_thread') {
    const id = `44444444-4444-4444-8444-${String(threads.length).padStart(12, '0')}`;
    const at = new Date().toISOString();
    threads.push({ id, category_id: args.p_category, author_id: ME, title: args.p_title, pinned: false, locked: false, removed: false, created_at: at, last_post_at: at, reply_count: 0 });
    posts.push({ id: `bbbbbbbb-bbbb-4bbb-8bbb-${String(posts.length).padStart(12, '0')}`, thread_id: id, author_id: ME, created_at: at, edited_at: null, deleted: false, removed: false, body: args.p_body });
    return { status: 200, body: id };
  }
  if (fn === 'my_entitlement') return { status: 200, body: { owns_game: false, game_access: false, status: 'active' } };
  if (fn === 'payments_enabled') return { status: 200, body: false };
  return { status: 204, body: null };
}

/** Answer everything that isn't the site itself; signed in, the browser holds a member's session. */
export interface Backend {
  signedIn?: boolean;
  admin?: boolean;
  /** Owns the 3D game. */
  owns?: boolean;
  /** Their account says they've played the 2D game. */
  played?: boolean;
  /** What's on sale, payments on; left out, payments are off. */
  selling?: string[];
  wallet?: { cash: number; lives: number };
}
export async function fakeBackend(page: Page, { signedIn = false, admin = false, owns = false, played = false, selling, wallet }: Backend = {}): Promise<void> {
  if (signedIn) {
    await page.addInitScript(({ me, played }) => {
      localStorage.setItem('hg.site.auth', JSON.stringify({
        access_token: 'x', refresh_token: 'y', expires_at: Math.floor(Date.now() / 1000) + 86_400,
        user: { id: me, email: 'player@example.com', verified: true, username: 'TannerTerry', played },
      }));
    }, { me: ME, played });
  }
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, async (route) => {
    const url = new URL(route.request().url());
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: 'application/json', body: body == null ? '' : JSON.stringify(body) });
    if (url.hostname.endsWith('.supabase.co')) {
      if (owns && url.pathname.endsWith('/rpc/my_entitlement')) return json(200, { owns_game: true, game_access: true, status: 'active', activated_at: '2026-12-22T10:00:00Z', licence_hint: 'AB12', reserved: false });
      if (selling && url.pathname.endsWith('/rpc/payments_enabled')) return json(200, true);
      if (selling && url.pathname === '/rest/v1/products') return json(200, selling.map((id) => ({ id })));
      if (wallet && url.pathname === '/rest/v1/wallets') return json(200, [wallet]);
      if (url.pathname.startsWith('/rest/v1/rpc/')) { const fn = url.pathname.split('/').pop()!; const args = (route.request().postDataJSON() ?? {}) as Record<string, string>; const a = admin ? adminRpc(fn, args) : undefined; const r = a === undefined ? rpc(fn, args) : { status: 200, body: a }; return json(r.status, r.body); }
      if (url.pathname.startsWith('/rest/v1/')) return json(200, rest(url.pathname.split('/').pop()!, url.search.slice(1)));
      if (url.pathname === '/auth/v1/user') return signedIn ? json(200, { id: ME, email: 'player@example.com', email_confirmed_at: '2026-12-01', user_metadata: { username: 'TannerTerry', played: played || route.request().method() === 'PUT' } }) : json(401, {});
      return json(404, {});
    }
    // Pictures and embeds from elsewhere (YouTube thumbnails): an empty answer, so nothing fails to load.
    if (route.request().resourceType() === 'image') return route.fulfill({ status: 200, contentType: 'image/gif', body: Buffer.from('R0lGODlhAQABAAAAACw=', 'base64') });
    return route.fulfill({ status: 204, body: '' });
  });
  // The site's own API (checkout, game session) isn't served by the static server.
  await page.route(/\/api\//, (route) => route.fulfill({ status: 404, contentType: 'application/json', body: '{}' }));
}
