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
export async function fakeBackend(page: Page, { signedIn = false } = {}): Promise<void> {
  if (signedIn) {
    await page.addInitScript((me) => {
      localStorage.setItem('hg.site.auth', JSON.stringify({
        access_token: 'x', refresh_token: 'y', expires_at: Math.floor(Date.now() / 1000) + 86_400,
        user: { id: me, email: 'player@example.com', verified: true, username: 'TannerTerry' },
      }));
    }, ME);
  }
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, async (route) => {
    const url = new URL(route.request().url());
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: 'application/json', body: body == null ? '' : JSON.stringify(body) });
    if (url.hostname.endsWith('.supabase.co')) {
      if (url.pathname.startsWith('/rest/v1/rpc/')) { const r = rpc(url.pathname.split('/').pop()!, (route.request().postDataJSON() ?? {}) as Record<string, string>); return json(r.status, r.body); }
      if (url.pathname.startsWith('/rest/v1/')) return json(200, rest(url.pathname.split('/').pop()!, url.search.slice(1)));
      if (url.pathname === '/auth/v1/user') return signedIn ? json(200, { id: ME, email: 'player@example.com', email_confirmed_at: '2026-12-01', user_metadata: { username: 'TannerTerry' } }) : json(401, {});
      return json(404, {});
    }
    // Pictures and embeds from elsewhere (YouTube thumbnails): an empty answer, so nothing fails to load.
    if (route.request().resourceType() === 'image') return route.fulfill({ status: 200, contentType: 'image/gif', body: Buffer.from('R0lGODlhAQABAAAAACw=', 'base64') });
    return route.fulfill({ status: 204, body: '' });
  });
  // The site's own API (checkout, game session) isn't served by the static server.
  await page.route(/\/api\//, (route) => route.fulfill({ status: 404, contentType: 'application/json', body: '{}' }));
}
