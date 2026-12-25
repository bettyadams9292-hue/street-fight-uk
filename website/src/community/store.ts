/**
 * The Community's data layer. The pages only talk to the `CommunityStore` interface. Two stores sit behind it:
 * `LiveStore` (community/live.ts), the forum on the Hard Graft accounts in Supabase (docs/PLATFORM.md, Forum), and
 * `PreviewStore` below, which keeps everything in this browser and is used only when the site has no accounts
 * backend (FORUM_LIVE off in config.ts).
 *
 * Reads are instant from what's been fetched so far, and `changed` fires when more arrives; writes return promises.
 * Roles are enforced by the backend, never by hiding buttons: the UI only hides what a role can't do.
 */
import { FORUM_LIVE } from '../config.js';
import { ARTICLES } from '../data/content.js';
import { Emitter, load, save } from '../lib/store.js';
import { LiveStore } from './live.js';

export type Role = 'member' | 'moderator' | 'admin' | 'official';

export interface User {
  id: string;
  name: string;
  role: Role;
  joined: number;
  /** One of the avatar swatches, picked from the name. */
  avatar: number;
  /** Your own account only (live forum): whether you own the game, and why you can't post if you can't. */
  ownsGame?: boolean;
  blocked?: string;
}

export interface Post {
  id: string;
  author: User;
  body: string;
  created: number;
  reactions: Record<Reaction, string[]>;
  removed?: boolean;
  /** Deleted by the person who wrote it. */
  deleted?: boolean;
  edited?: number;
}

export interface Thread {
  id: string;
  category: string;
  title: string;
  author: User;
  created: number;
  lastActive: number;
  pinned: boolean;
  locked: boolean;
  posts: Post[];
  views: number;
  /** Taken down by a moderator (only staff see these). */
  removed?: boolean;
}

export type Reaction = 'respect' | 'laugh' | 'fire';
export const REACTIONS: { id: Reaction; label: string; glyph: string }[] = [
  { id: 'respect', label: 'Respect', glyph: '\u270a' },
  { id: 'fire', label: 'Fire', glyph: '\ud83d\udd25' },
  { id: 'laugh', label: 'Funny', glyph: '\ud83d\ude02' },
];

export interface Category {
  id: string;
  name: string;
  about: string;
  group: string;
  /** Only staff can start threads here. */
  staffOnly?: boolean;
  /** Read and written only by accounts that own the game (the live forum only). */
  ownersOnly?: boolean;
}

export const GROUPS: { name: string; categories: Category[] }[] = [
  { name: 'General', categories: [
    { id: 'general', name: 'General Discussion', about: 'Anything Hard Graft that doesn\u2019t fit anywhere else.', group: 'General' },
    { id: 'introductions', name: 'Introductions', about: 'New here? Say who you are and what you play.', group: 'General' },
    { id: 'chat', name: 'Community Chat', about: 'Off-topic, music, football, whatever.', group: 'General' },
    ...(FORUM_LIVE ? [{ id: 'owners', name: 'Owners\u2019 Lounge', about: 'For players who own the game.', group: 'General', ownersOnly: true }] : []),
  ] },
  { name: 'Game Discussion', categories: [
    { id: 'gameplay', name: 'Gameplay Discussion', about: 'Fights, styles, bosses and the way you play.', group: 'Game Discussion' },
    { id: 'tips', name: 'Tips & Tricks', about: 'Share what works. Strings, money, getting about.', group: 'Game Discussion' },
    { id: 'progression', name: 'Characters & Progression', about: 'Builds, levels, kit, buffs and drip.', group: 'Game Discussion' },
    { id: 'locations', name: 'Locations & Exploration', about: 'Side streets, stashes, the Metro, the towns out east.', group: 'Game Discussion' },
  ] },
  { name: 'Feedback', categories: [
    { id: 'suggestions', name: 'Suggestions & Ideas', about: 'What should be in the game?', group: 'Feedback' },
    { id: 'features', name: 'Feature Requests', about: 'One feature per thread, please.', group: 'Feedback' },
    { id: 'bugs', name: 'Bug Reports', about: 'What happened, what you expected, your device and browser.', group: 'Feedback' },
    { id: 'improvements', name: 'Improvements', about: 'Things that are there but could be better.', group: 'Feedback' },
  ] },
  { name: 'Hard Graft Online', categories: [
    { id: 'multiplayer', name: 'Multiplayer Discussion', about: 'What online should be. It isn\u2019t live yet.', group: 'Hard Graft Online' },
    { id: 'server-news', name: 'Server News', about: 'Server status and maintenance, once there are servers.', group: 'Hard Graft Online', staffOnly: true },
    { id: 'battles', name: 'Player Battles', about: 'Call-outs and results, ready for launch.', group: 'Hard Graft Online' },
    { id: 'crews', name: 'Crews & Rivalries', about: 'Start a crew. Recruit. Name your rivals.', group: 'Hard Graft Online' },
  ] },
  { name: 'Announcements', categories: [
    { id: 'announcements', name: 'Official Announcements', about: 'News from the Hard Graft team.', group: 'Announcements', staffOnly: true },
    { id: 'dev-updates', name: 'Development Updates', about: 'What\u2019s been built, as it lands.', group: 'Announcements', staffOnly: true },
    { id: 'patch-notes', name: 'Patch Notes', about: 'What changed in each update.', group: 'Announcements', staffOnly: true },
    { id: 'events', name: 'Events', about: 'Community nights and competitions.', group: 'Announcements', staffOnly: true },
  ] },
];

/** Each group's colour, for the square beside a board's name (the name itself stays in plain text). */
export const GROUP_COLOURS: Record<string, string> = {
  General: '#A5A3A0', 'Game Discussion': '#D60912', Feedback: '#E0A400', 'Hard Graft Online': '#2F7DE1', Announcements: '#43D13A',
};

export const CATEGORIES: Category[] = GROUPS.flatMap((g) => g.categories);
export const category = (id: string) => CATEGORIES.find((c) => c.id === id);

export type Sort = 'active' | 'new' | 'top';

export interface CommunityStore {
  readonly live: boolean;
  readonly changed: Emitter<void>;
  me(): User | null;
  /** Preview only: pick a name. The live forum signs in with a Hard Graft account (/login). */
  signIn(name: string): User;
  signOut(): void;
  /** What's known so far; the live store fetches more in the background and fires `changed`. */
  threads(categoryId: string | null, sort: Sort, query?: string): Thread[];
  thread(id: string): Thread | undefined;
  /** Still fetching this thread (live), so a page can wait rather than say it doesn't exist. */
  loading(id: string): boolean;
  /** Why the last fetch failed, if it did. */
  readonly problem: string | null;
  createThread(categoryId: string, title: string, body: string): Promise<Thread>;
  reply(threadId: string, body: string): Promise<Post>;
  react(threadId: string, postId: string, r: Reaction): Promise<void>;
  report(threadId: string, postId: string, reason: string): Promise<void>;
  /** Your own posts only. */
  editPost(threadId: string, postId: string, body: string): Promise<void>;
  deletePost(threadId: string, postId: string): Promise<void>;
  /** Staff only. */
  setPinned(threadId: string, on: boolean): Promise<void>;
  setLocked(threadId: string, on: boolean): Promise<void>;
  removePost(threadId: string, postId: string): Promise<void>;
  reports(): { threadId: string; postId: string; reason: string; at: number }[];
}

export const canModerate = (u: User | null): boolean => !!u && (u.role === 'moderator' || u.role === 'admin');
export const canPostIn = (u: User | null, c: Category): boolean =>
  !!u && !u.blocked && (!c.staffOnly || u.role !== 'member') && (!c.ownersOnly || !!u.ownsGame || canModerate(u));
/** Boards you can see: the Owners' Lounge only if you own the game (or are staff). */
export const canRead = (u: User | null, c: Category): boolean => !c.ownersOnly || !!u?.ownsGame || canModerate(u);

export function validName(name: string): string | null {
  const n = name.trim();
  if (n.length < 3 || n.length > 20) return 'Use 3 to 20 characters.';
  if (!/^[A-Za-z0-9_.-]+$/.test(n)) return 'Use letters, numbers, dots, dashes and underscores only.';
  if (/^(hardgraft|hard.?graft|admin|moderator|leeko|official)/i.test(n)) return 'That name is reserved.';
  return null;
}

export const avatarFor = (name: string) => [...name].reduce((s, c) => s + c.charCodeAt(0), 0) % 6;
export const empty = (): Record<Reaction, string[]> => ({ respect: [], laugh: [], fire: [] });
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const TEAM: User = { id: 'team', name: 'Hard Graft', role: 'official', joined: Date.parse('2026-11-12'), avatar: 0 };

const PREVIEW_RULES = 'The forum is in preview: accounts aren\u2019t live yet, so anything you post stays in your own browser and nobody else can see it. When accounts go live, posting will need a sign-in and threads will be shared.';
const LIVE_RULES = 'Posting needs a free Hard Graft account with a verified email. The Owners\u2019 Lounge is for players who own the game. Moderators can pin, lock and remove posts, and anyone can report a post with the flag under it.';

/** Sorts a list of threads the way every board does: pinned first, then by the chosen order. */
export function sortThreads(list: Thread[], sort: Sort, query = ''): Thread[] {
  const q = query.trim().toLowerCase();
  if (q) list = list.filter((t) => t.title.toLowerCase().includes(q) || t.posts.some((p) => !p.removed && !p.deleted && p.body.toLowerCase().includes(q)));
  const score = (t: Thread) => t.posts.reduce((s, p) => s + Object.values(p.reactions).reduce((a, r) => a + r.length, 0), 0) + t.posts.length;
  const by = sort === 'new' ? (t: Thread) => t.created : sort === 'top' ? score : (t: Thread) => t.lastActive;
  return [...list].sort((a, b) => Number(b.pinned) - Number(a.pinned) || by(b) - by(a));
}

/**
 * The official posts every visitor sees: real announcements, never made-up members. On the live forum they're
 * read-only (locked): replies go in the forum's own threads.
 */
export function seed(live = false): Thread[] {
  const at = (d: string) => Date.parse(d + 'T12:00:00');
  const welcome: Thread = {
    id: 'welcome', category: 'general', title: 'Read this first: how the Community works', author: TEAM,
    created: at('2026-12-19'), lastActive: at('2026-12-19'), pinned: true, locked: true, views: 0,
    posts: [{ id: 'welcome-1', author: TEAM, created: at('2026-12-19'), reactions: empty(), body:
      'Welcome to the Hard Graft Community.\n\nThe rules are short. Talk about the game and each other\u2019s ideas, not each other. No hate, no threats, no doxxing, no spam. Keep spoilers out of thread titles. Bug reports go in Bug Reports with your device and browser.\n\n' + (live ? LIVE_RULES : PREVIEW_RULES) }],
  };
  const fromNews = ARTICLES.filter((a) => a.slug !== 'the-website-is-here').map<Thread>((a) => ({
    id: 'news-' + a.slug,
    category: a.category === 'Development diary' ? 'dev-updates' : a.category === 'Patch notes' ? 'patch-notes' : 'announcements',
    title: a.title, author: TEAM, created: at(a.date), lastActive: at(a.date), pinned: !!a.featured, locked: live, views: 0,
    posts: [{ id: a.slug + '-1', author: TEAM, created: at(a.date), reactions: empty(), body: (a.forum ?? a.body).join('\n\n') + (a.gallery?.length ? `\n\nScreenshots of the new build are on the news page.` : '') + (a.suggest ? `\n\nGot a suggestion? Add it under the article, or start a thread in Suggestions & Ideas.` : '') + `\n\n${a.photos ? 'Pictures and the full post' : 'Full post'}: /news/${a.slug}` }],
  }));
  return [welcome, ...fromNews];
}

/** Keeps the forum in this browser. Nothing leaves the device. */
class PreviewStore implements CommunityStore {
  readonly live = false;
  readonly changed = new Emitter<void>();
  private user: User | null = load('forum.me', null);
  private mine: Thread[] = load('forum.threads', []);
  private official: Thread[] = seed();
  /** Your replies and reactions on the official threads, kept separately so seed updates still land. */
  private extra: Record<string, { posts: Post[]; reactions: Record<string, Record<Reaction, string[]>> }> = load('forum.extra', {});
  private flagged: { threadId: string; postId: string; reason: string; at: number }[] = load('forum.reports', []);

  me() {
    return this.user;
  }

  signIn(name: string): User {
    // Preview accounts are always ordinary members: no way to grant staff powers from the browser.
    this.user = { id: 'local-' + name.toLowerCase(), name: name.trim(), role: 'member', joined: Date.now(), avatar: avatarFor(name) };
    save('forum.me', this.user);
    this.changed.emit();
    return this.user;
  }

  signOut(): void {
    this.user = null;
    save('forum.me', null);
    this.changed.emit();
  }

  private all(): Thread[] {
    const merged = this.official.map((t) => {
      const x = this.extra[t.id];
      if (!x) return t;
      const posts = t.posts.map((p) => ({ ...p, reactions: x.reactions[p.id] ?? p.reactions })).concat(x.posts);
      return { ...t, posts, lastActive: Math.max(t.lastActive, ...posts.map((p) => p.created)) };
    });
    return [...merged, ...this.mine];
  }

  readonly problem = null;

  threads(categoryId: string | null, sort: Sort, query = ''): Thread[] {
    return sortThreads(this.all().filter((t) => !categoryId || t.category === categoryId), sort, query);
  }

  thread(id: string) {
    return this.all().find((t) => t.id === id);
  }

  loading(): boolean {
    return false;
  }

  async createThread(categoryId: string, title: string, body: string): Promise<Thread> {
    const u = this.need();
    const c = category(categoryId);
    if (!c || !canPostIn(u, c)) throw new Error('You can\u2019t start a thread here.');
    const now = Date.now();
    const t: Thread = { id: uid(), category: categoryId, title: title.trim().slice(0, 120), author: u, created: now, lastActive: now, pinned: false, locked: false, views: 0,
      posts: [{ id: uid(), author: u, body: body.trim().slice(0, 10000), created: now, reactions: empty() }] };
    this.mine.unshift(t);
    this.persist();
    return t;
  }

  async reply(threadId: string, body: string): Promise<Post> {
    const u = this.need();
    const t = this.thread(threadId);
    if (!t) throw new Error('That thread has gone.');
    if (t.locked) throw new Error('This thread is locked.');
    const p: Post = { id: uid(), author: u, body: body.trim().slice(0, 10000), created: Date.now(), reactions: empty() };
    const own = this.mine.find((m) => m.id === threadId);
    if (own) {
      own.posts.push(p);
      own.lastActive = p.created;
    } else {
      (this.extra[threadId] ??= { posts: [], reactions: {} }).posts.push(p);
    }
    this.persist();
    return p;
  }

  async react(threadId: string, postId: string, r: Reaction): Promise<void> {
    const u = this.need();
    const t = this.thread(threadId);
    const p = t?.posts.find((x) => x.id === postId);
    if (!t || !p) return;
    const list = p.reactions[r];
    const next = list.includes(u.id) ? list.filter((x) => x !== u.id) : [...list, u.id];
    const own = this.mine.find((m) => m.id === threadId);
    if (own) {
      own.posts.find((x) => x.id === postId)!.reactions[r] = next;
    } else {
      const x = (this.extra[threadId] ??= { posts: [], reactions: {} });
      const mineReply = x.posts.find((q) => q.id === postId);
      if (mineReply) mineReply.reactions[r] = next;
      else (x.reactions[postId] ??= { ...p.reactions })[r] = next;
    }
    this.persist();
  }

  async report(threadId: string, postId: string, reason: string): Promise<void> {
    this.need();
    this.flagged.push({ threadId, postId, reason: reason.slice(0, 500), at: Date.now() });
    save('forum.reports', this.flagged);
  }

  /** One of your own posts, wherever it's kept. */
  private ownPost(threadId: string, postId: string): Post {
    const u = this.need();
    const p = this.mine.find((m) => m.id === threadId)?.posts.find((x) => x.id === postId)
      ?? this.extra[threadId]?.posts.find((x) => x.id === postId);
    if (!p || p.author.id !== u.id) throw new Error('You can only change your own posts.');
    return p;
  }

  async editPost(threadId: string, postId: string, body: string): Promise<void> {
    const p = this.ownPost(threadId, postId);
    if (body.trim().length < 2) throw new Error('Write something first.');
    p.body = body.trim().slice(0, 10000);
    p.edited = Date.now();
    this.persist();
  }

  async deletePost(threadId: string, postId: string): Promise<void> {
    const p = this.ownPost(threadId, postId);
    const own = this.mine.find((m) => m.id === threadId);
    // Deleting the opening post of your own thread with no replies takes the whole thread.
    if (own && own.posts[0].id === postId && own.posts.length === 1) this.mine = this.mine.filter((m) => m !== own);
    else p.deleted = true;
    this.persist();
  }

  async setPinned(threadId: string, on: boolean): Promise<void> {
    this.staff();
    const t = this.mine.find((m) => m.id === threadId);
    if (t) t.pinned = on;
    this.persist();
  }

  async setLocked(threadId: string, on: boolean): Promise<void> {
    this.staff();
    const t = this.mine.find((m) => m.id === threadId);
    if (t) t.locked = on;
    this.persist();
  }

  async removePost(threadId: string, postId: string): Promise<void> {
    this.staff();
    const p = this.mine.find((m) => m.id === threadId)?.posts.find((x) => x.id === postId);
    if (p) p.removed = true;
    this.persist();
  }

  reports() {
    this.staff();
    return this.flagged;
  }

  private need(): User {
    if (!this.user) throw new Error('Sign in to do that.');
    return this.user;
  }

  private staff(): void {
    if (!canModerate(this.user)) throw new Error('Staff only.');
  }

  private persist(): void {
    save('forum.threads', this.mine);
    save('forum.extra', this.extra);
    this.changed.emit();
  }
}

export const community: CommunityStore = FORUM_LIVE ? new LiveStore() : new PreviewStore();
