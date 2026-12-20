/**
 * The forum on the Hard Graft accounts (platform stage 5, docs/PLATFORM.md, Forum). Reads come straight from the
 * database's forum tables, which Row Level Security already limits to what the caller may see (the Owners' Lounge
 * only for owners, removed threads only for staff, deleted and removed posts blanked by forum_post_view). Every write
 * is one of the database's forum_* or mod_* functions, which check the account, its role, its status and a rate
 * limit. Nothing here decides who may do what: it only asks, and says plainly when the answer is no.
 *
 * Reads return what's been fetched so far and fetch the rest in the background; `changed` fires when it lands, and
 * the pages redraw. A board fetches its latest threads with all their posts, reactions and authors in a few
 * requests. That's right for a forum this size; once boards run to thousands of posts, a summary view (first and
 * last post, counts) should replace the posts in the list query (docs/PLATFORM.md, Forum, Later).
 */
import { authChanged, AuthError, currentUser, ready, rpc, select, signOut as authSignOut } from '../lib/auth.js';
import { Emitter } from '../lib/store.js';
import {
  avatarFor, canModerate, empty, seed, sortThreads,
  type CommunityStore, type Post, type Reaction, type Role, type Sort, type Thread, type User,
} from './store.js';

interface ThreadRow {
  id: string; category_id: string; author_id: string; title: string; pinned: boolean; locked: boolean; removed: boolean;
  created_at: string; last_post_at: string; reply_count: number;
}
interface PostRow {
  id: string; thread_id: string; author_id: string; created_at: string; edited_at: string | null;
  deleted: boolean; removed: boolean; body: string | null;
}
interface CardRow { id: string; username: string; role: string; created_at: string }
interface ReactRow { post_id: string; user_id: string; reaction: Reaction }

const THREAD_COLS = 'id,category_id,author_id,title,pinned,locked,removed,created_at,last_post_at,reply_count';
/** Threads a board fetches at a time. */
const PAGE = 60;
/** A board or thread fetched in the last this-many milliseconds isn't fetched again on every redraw. */
const FRESH = 20_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** What each refusal from the database means, in the forum's words. */
const REFUSALS: [string, string][] = [
  ['not_signed_in', 'Log in to do that.'],
  ['email_not_verified', 'Verify your email first: follow the link we sent you.'],
  ['account_restricted', 'Your account is suspended, so you can read but not post.'],
  ['rate_limited', 'That\u2019s a lot of posts in a short time. Give it a few minutes.'],
  ['staff_only', 'Only the Hard Graft team can start threads on this board.'],
  ['no_such_board', 'You can\u2019t post on that board.'],
  ['no_such_thread', 'That thread has gone.'],
  ['no_such_post', 'That post has gone.'],
  ['thread_locked', 'This thread is locked.'],
  ['not_your_post', 'You can only change your own posts.'],
  ['not allowed', 'Only moderators can do that.'],
];

export function forumMessage(e: unknown): string {
  const text = e instanceof Error ? `${e.message} ${(e as AuthError).code ?? ''}`.toLowerCase() : '';
  const hit = REFUSALS.find(([key]) => text.includes(key));
  if (hit) return hit[1];
  if (text.includes('failed to fetch') || text.includes('network')) return 'Couldn\u2019t reach the forum. Check your connection and try again.';
  return 'Something went wrong. Try again.';
}

function fail(e: unknown): never {
  throw new Error(forumMessage(e));
}

const chunks = <T>(list: T[], n: number): T[][] => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));
const asRole = (r: string): Role => (r === 'admin' || r === 'moderator' ? r : 'member');
/** PostgREST's `ilike` takes * as the wildcard; anything that would break its syntax is dropped from a search. */
const likeTerm = (q: string) => encodeURIComponent(`*${q.replace(/[*,()"\\]/g, ' ').trim()}*`);

export class LiveStore implements CommunityStore {
  readonly live = true;
  readonly changed = new Emitter<void>();
  problem: string | null = null;
  private official = seed(true);
  private cache = new Map<string, Thread>();
  private fetchedAt = new Map<string, number>();
  private inFlight = new Set<string>();
  private people = new Map<string, User>();
  private account: { role: Role; ownsGame: boolean; status: string; username: string } | null = null;
  private flagged: { threadId: string; postId: string; reason: string; at: number }[] = [];

  constructor() {
    // Who you are changes what you can see (the Owners' Lounge, removed threads), so start again on sign-in or out.
    authChanged.on(() => {
      this.account = null;
      this.cache.clear();
      this.fetchedAt.clear();
      void this.loadAccount();
      this.changed.emit();
    });
    void ready.then(() => this.loadAccount());
  }

  private async loadAccount(): Promise<void> {
    const u = currentUser();
    if (!u) return;
    try {
      const [ent, [card]] = await Promise.all([
        rpc<{ owns_game: boolean; game_access: boolean; status: string }>('my_entitlement'),
        select<CardRow>('profile_cards', `select=id,username,role,created_at&id=eq.${u.id}`),
      ]);
      if (currentUser()?.id !== u.id) return;
      this.account = { role: asRole(card?.role ?? 'member'), ownsGame: !!ent?.game_access, status: ent?.status ?? 'active', username: card?.username ?? u.username };
      if (canModerate(this.me())) void this.loadReports();
      this.changed.emit();
    } catch {
      /* The forum still reads; posting will say what's wrong. */
    }
  }

  me(): User | null {
    const u = currentUser();
    if (!u) return null;
    const name = this.account?.username || u.username || 'You';
    const blocked = !u.verified ? 'Verify your email to post: follow the link we sent you.'
      : this.account?.status === 'suspended' ? 'Your account is suspended, so you can read but not post.' : undefined;
    return { id: u.id, name, role: this.account?.role ?? 'member', joined: 0, avatar: avatarFor(name), ownsGame: this.account?.ownsGame ?? false, blocked };
  }

  signIn(): User {
    throw new Error('Log in with your Hard Graft account.');
  }

  signOut(): void {
    void authSignOut();
  }

  // ------------------------------------------------------------------------------------------- reading
  threads(categoryId: string | null, sort: Sort, query = ''): Thread[] {
    const q = query.trim();
    const key = `list:${categoryId ?? ''}:${sort}:${q.toLowerCase()}`;
    if (this.stale(key)) void this.fetchList(key, categoryId, sort, q);
    const staff = canModerate(this.me());
    const mine = [...this.cache.values()].filter((t) => (!categoryId || t.category === categoryId) && (staff || !t.removed));
    const theirs = this.official.filter((t) => !categoryId || t.category === categoryId);
    return sortThreads([...theirs, ...mine], sort, q);
  }

  thread(id: string): Thread | undefined {
    const official = this.official.find((t) => t.id === id);
    if (official) return official;
    if (this.stale(`thread:${id}`)) void this.fetchThread(id);
    return this.cache.get(id);
  }

  loading(id: string): boolean {
    return this.inFlight.has(`thread:${id}`);
  }

  reports() {
    if (!canModerate(this.me())) throw new Error('Only moderators can do that.');
    return this.flagged;
  }

  private stale(key: string): boolean {
    return !this.inFlight.has(key) && Date.now() - (this.fetchedAt.get(key) ?? 0) > FRESH;
  }

  private async run(key: string, job: () => Promise<void>): Promise<void> {
    this.inFlight.add(key);
    try {
      await job();
      this.problem = null;
    } catch (e) {
      this.problem = forumMessage(e);
    } finally {
      this.inFlight.delete(key);
      this.fetchedAt.set(key, Date.now());
      this.changed.emit();
    }
  }

  private fetchList(key: string, categoryId: string | null, sort: Sort, q: string): Promise<void> {
    return this.run(key, async () => {
      const order = sort === 'new' ? 'created_at.desc' : sort === 'top' ? 'reply_count.desc,last_post_at.desc' : 'last_post_at.desc';
      let query = `select=${THREAD_COLS}&order=pinned.desc,${order}&limit=${PAGE}`;
      if (categoryId) query += `&category_id=eq.${encodeURIComponent(categoryId)}`;
      if (q) query += `&title=ilike.${likeTerm(q)}`;
      await this.hydrate(await select<ThreadRow>('forum_threads', query));
    });
  }

  private fetchThread(id: string): Promise<void> {
    return this.run(`thread:${id}`, async () => {
      if (!UUID.test(id)) return;
      const rows = await select<ThreadRow>('forum_threads', `select=${THREAD_COLS}&id=eq.${id}`);
      if (!rows.length) this.cache.delete(id);
      await this.hydrate(rows);
      this.fetchedAt.set(`thread:${id}`, Date.now());
    });
  }

  /** Threads, with their posts, reactions and authors, into the cache. */
  private async hydrate(rows: ThreadRow[]): Promise<void> {
    if (!rows.length) return;
    const posts: PostRow[] = [];
    for (const ids of chunks(rows.map((r) => r.id), 40)) {
      posts.push(...await select<PostRow>('forum_post_view', `select=*&thread_id=in.(${ids.join(',')})&order=created_at.asc&limit=5000`));
    }
    const reacts: ReactRow[] = [];
    for (const ids of chunks(posts.map((p) => p.id), 60)) {
      reacts.push(...await select<ReactRow>('forum_reactions', `select=post_id,user_id,reaction&post_id=in.(${ids.join(',')})`));
    }
    const unknown = [...new Set([...rows.map((r) => r.author_id), ...posts.map((p) => p.author_id)])].filter((id) => !this.people.has(id));
    for (const ids of chunks(unknown, 60)) {
      for (const c of await select<CardRow>('profile_cards', `select=id,username,role,created_at&id=in.(${ids.join(',')})`)) {
        this.people.set(c.id, { id: c.id, name: c.username, role: asRole(c.role), joined: Date.parse(c.created_at), avatar: avatarFor(c.username) });
      }
    }
    const person = (id: string): User => this.people.get(id) ?? { id, name: 'Former member', role: 'member', joined: 0, avatar: 0 };
    const byPost = new Map<string, Record<Reaction, string[]>>();
    for (const r of reacts) (byPost.get(r.post_id) ?? byPost.set(r.post_id, empty()).get(r.post_id)!)[r.reaction].push(r.user_id);
    for (const r of rows) {
      const mine = posts.filter((p) => p.thread_id === r.id).map<Post>((p) => ({
        id: p.id, author: person(p.author_id), body: p.body ?? '', created: Date.parse(p.created_at),
        reactions: byPost.get(p.id) ?? empty(), deleted: p.deleted || undefined, removed: p.removed || undefined,
        edited: p.edited_at ? Date.parse(p.edited_at) : undefined,
      }));
      if (!mine.length) continue;
      this.cache.set(r.id, {
        id: r.id, category: r.category_id, title: r.title, author: person(r.author_id),
        created: Date.parse(r.created_at), lastActive: Date.parse(r.last_post_at), pinned: r.pinned, locked: r.locked,
        removed: r.removed || undefined, posts: mine, views: 0,
      });
      this.fetchedAt.set(`thread:${r.id}`, Date.now());
    }
  }

  private async loadReports(): Promise<void> {
    try {
      const rows = await select<{ post_id: string; reason: string; created_at: string; post: { thread_id: string } | null }>(
        'forum_reports', 'select=post_id,reason,created_at,post:forum_posts(thread_id)&resolved_at=is.null&order=created_at.desc&limit=100');
      this.flagged = rows.map((r) => ({ threadId: r.post?.thread_id ?? '', postId: r.post_id, reason: r.reason, at: Date.parse(r.created_at) }));
      this.changed.emit();
    } catch {
      this.flagged = [];
    }
  }

  // ------------------------------------------------------------------------------------------- writing
  /** After a write, the thread is fetched again so everyone's view matches what the database now holds. */
  private async refresh(threadId: string): Promise<Thread> {
    this.fetchedAt.delete(`thread:${threadId}`);
    await this.fetchThread(threadId);
    for (const key of [...this.fetchedAt.keys()]) if (key.startsWith('list:')) this.fetchedAt.delete(key);
    const t = this.cache.get(threadId);
    if (!t) throw new Error('That thread has gone.');
    return t;
  }

  async createThread(categoryId: string, title: string, body: string): Promise<Thread> {
    const id = await rpc<string>('forum_create_thread', { p_category: categoryId, p_title: title.trim(), p_body: body.trim() }).catch(fail);
    return this.refresh(id);
  }

  async reply(threadId: string, body: string): Promise<Post> {
    const id = await rpc<string>('forum_reply', { p_thread: threadId, p_body: body.trim() }).catch(fail);
    const t = await this.refresh(threadId);
    return t.posts.find((p) => p.id === id) ?? t.posts[t.posts.length - 1];
  }

  async react(threadId: string, postId: string, r: Reaction): Promise<void> {
    await rpc<boolean>('forum_react', { p_post: postId, p_reaction: r }).catch(fail);
    await this.refresh(threadId);
  }

  async report(_threadId: string, postId: string, reason: string): Promise<void> {
    await rpc('forum_report', { p_post: postId, p_reason: reason.slice(0, 500) }).catch(fail);
  }

  async editPost(threadId: string, postId: string, body: string): Promise<void> {
    if (body.trim().length < 2) throw new Error('Write something first.');
    await rpc('forum_edit_post', { p_post: postId, p_body: body.trim() }).catch(fail);
    await this.refresh(threadId);
  }

  async deletePost(threadId: string, postId: string): Promise<void> {
    await rpc('forum_delete_post', { p_post: postId }).catch(fail);
    await this.refresh(threadId);
  }

  async setPinned(threadId: string, on: boolean): Promise<void> {
    await rpc('mod_thread', { p_thread: threadId, p_pinned: on, p_locked: null, p_removed: null, reason: on ? 'Pinned from the thread' : 'Unpinned from the thread' }).catch(fail);
    await this.refresh(threadId);
  }

  async setLocked(threadId: string, on: boolean): Promise<void> {
    await rpc('mod_thread', { p_thread: threadId, p_pinned: null, p_locked: on, p_removed: null, reason: on ? 'Locked from the thread' : 'Unlocked from the thread' }).catch(fail);
    await this.refresh(threadId);
  }

  async removePost(threadId: string, postId: string): Promise<void> {
    await rpc('mod_remove_post', { p_post: postId, p_removed: true, reason: 'Removed by a moderator from the thread' }).catch(fail);
    await this.refresh(threadId);
    this.flagged = this.flagged.filter((f) => f.postId !== postId);
  }
}
