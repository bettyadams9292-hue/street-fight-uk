/**
 * The Community forum, laid out the way modern forums are: a feed of threads with a sidebar of boards, threads
 * as conversations with quote, reply, reactions and editing, and one composer (with formatting and a preview)
 * used everywhere. Data goes through community/store.ts.
 */
import {
  canModerate, canPostIn, canRead, category, CATEGORIES, community, GROUP_COLOURS, GROUPS, REACTIONS, validName,
  type Category, type Post, type Sort, type Thread, type User,
} from '../community/store.js';
import { h, icon, timeAgo, toast } from '../lib/dom.js';
import { load, save } from '../lib/store.js';
import { go, type Page } from '../lib/router.js';
import { confirmBox } from './shared.js';

const META = { title: 'Community', description: 'The Hard Graft community forum: gameplay, tips, feedback, bug reports and Hard Graft Online.' };

// ------------------------------------------------------------------------------------- read / unread
/** How many posts of each thread you've seen, kept in this browser, so new replies stand out. */
let seen: Record<string, number> = load('forum.seen', {});
const unread = (t: Thread) => (seen[t.id] ?? 0) < t.posts.length;
function markSeen(t: Thread): void {
  if (seen[t.id] === t.posts.length) return;
  seen = { ...seen, [t.id]: t.posts.length };
  save('forum.seen', seen);
}

// -------------------------------------------------------------------------------------------- pieces
function avatar(u: User, size: '' | '.lg' | '.sm' = ''): HTMLElement {
  return h(`span.avatar.a${u.avatar}${size}`, { 'aria-hidden': 'true', title: u.name }, u.name[0]);
}

function roleTag(u: User): HTMLElement | null {
  if (u.role === 'member') return null;
  return h('span.role', { class: u.role }, u.role === 'official' ? 'Team' : u.role === 'admin' ? 'Admin' : 'Moderator');
}

function boardChip(c: Category | undefined): HTMLElement | null {
  if (!c) return null;
  return h('a.board-chip', { href: `/community/c/${c.id}` }, h('i', { style: { background: GROUP_COLOURS[c.group] }, 'aria-hidden': 'true' }), c.name);
}

function previewNote(): HTMLElement | null {
  if (community.live) {
    const me = community.me();
    if (community.problem) return h('div.fm-note', { role: 'alert' }, icon('lock', 18), h('p', h('b', 'The forum didn\u2019t load. '), community.problem));
    if (me?.blocked) return h('div.fm-note', { role: 'note' }, icon('lock', 18), h('p', me.blocked));
    return null;
  }
  return h('div.fm-note', { role: 'note' }, icon('lock', 18),
    h('p', h('b', 'Preview. '), 'Accounts aren\u2019t live yet, so what you post stays in this browser and nobody else sees it. The team\u2019s posts are real.'));
}

/** On the live forum you log in with your Hard Graft account and come back to the page you were on. */
const toLogin = () => go(`/login?next=${encodeURIComponent(location.pathname + location.hash)}`);

export function signInDialog(after: () => void): void {
  if (community.live) return toLogin();
  const input = h('input', { id: 'si-name', name: 'name', required: true, minlength: '3', maxlength: '20', autocomplete: 'username' }) as HTMLInputElement;
  const err = h('p.err', { id: 'si-err', role: 'alert' });
  const dlg = h('dialog.dialog', { 'aria-labelledby': 'si-title' }) as HTMLDialogElement;
  const form = h('form', { method: 'dialog' },
    h('h2', { id: 'si-title' }, 'Pick a username'),
    h('p.muted', community.live ? 'Sign in to your Hard Graft account.' : 'In preview there\u2019s no password: your name is kept in this browser so you can try the forum. Real accounts come later.'),
    h('div.field', h('label', { for: 'si-name' }, 'Username'), input, h('span.hint', '3 to 20 letters, numbers, dots, dashes or underscores.'), err),
    h('div.acts', h('button.btn.small', { type: 'button', on: { click: () => dlg.close() } }, 'Cancel'), h('button.btn.red.small', { type: 'submit' }, 'Sign in')),
  );
  form.addEventListener('submit', (e) => {
    const problem = validName(input.value);
    if (problem) {
      e.preventDefault();
      err.textContent = problem;
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', 'si-err');
      return;
    }
    community.signIn(input.value);
    toast(`Signed in as ${input.value.trim()}`);
    after();
  });
  dlg.append(form);
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
  input.focus();
}

// ------------------------------------------------------------------------------------ formatted text
/**
 * A small, safe subset of Markdown, built as DOM nodes (never HTML strings): **bold**, _italic_, `code`,
 * "> " quotes, "- " lists, links to web pages and to this site's own pages. Links to other sites are marked
 * nofollow and open in a new tab.
 */
const INLINE = /(\*\*[^*\n]+\*\*|_[^_\n]+_|`[^`\n]+`|https?:\/\/[^\s<>()]+[^\s<>().,!?;:'"]|\/(?:news|community|music|cartoons|game|online|store|play)(?:\/[\w\-/?=&]*)?)/g;

function inline(text: string): Node[] {
  const out: Node[] = [];
  text.split(INLINE).forEach((part, i) => {
    if (!part) return;
    if (i % 2 === 0) return part.split('\n').forEach((line, j) => (j && out.push(h('br')), out.push(document.createTextNode(line))));
    if (part.startsWith('**')) out.push(h('strong', part.slice(2, -2)));
    else if (part.startsWith('_')) out.push(h('em', part.slice(1, -1)));
    else if (part.startsWith('`')) out.push(h('code', part.slice(1, -1)));
    else if (part.startsWith('/')) out.push(h('a', { href: part }, part));
    else out.push(h('a', { href: part, target: '_blank', rel: 'nofollow ugc noopener' }, part.replace(/^https?:\/\//, '')));
  });
  return out;
}

export function rich(text: string): HTMLElement {
  const box = h('div.rich');
  for (const block of text.replace(/\r/g, '').split(/\n{2,}/)) {
    const lines = block.split('\n');
    if (lines.every((l) => l.startsWith('>'))) {
      const inner = lines.map((l) => l.replace(/^>\s?/, '')).join('\n');
      const m = inner.match(/^\*\*(.+?)\*\* wrote:\n?/);
      box.append(h('blockquote', m ? h('cite', m[1]) : null, rich(m ? inner.slice(m[0].length) : inner)));
    } else if (lines.every((l) => /^[-*] /.test(l))) {
      box.append(h('ul', lines.map((l) => h('li', inline(l.slice(2))))));
    } else box.append(h('p', inline(block)));
  }
  return box;
}

const excerpt = (t: Thread) => t.posts[0].body.replace(/^>.*$/gm, '').replace(/[*_`>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 160);

// --------------------------------------------------------------------------------------- the composer
interface ComposerOpts {
  id: string;
  label: string;
  placeholder: string;
  value?: string;
  /** Where the draft is kept while you write, so leaving the page doesn't lose it. */
  draftKey?: string;
}

interface Composer { el: HTMLElement; ta: HTMLTextAreaElement; clear: () => void; insert: (text: string) => void }

/** A text box with formatting buttons and a Write / Preview switch. */
function composer(o: ComposerOpts): Composer {
  const ta = h('textarea', { id: o.id, name: o.id, maxlength: '10000', placeholder: o.placeholder }) as HTMLTextAreaElement;
  ta.value = o.value ?? (o.draftKey ? load<string>(o.draftKey, '') : '');
  const preview = h('div.cmp-preview', { hidden: true, 'aria-live': 'polite' });
  const count = h('span.cmp-count');
  const grow = () => {
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(Math.max(ta.scrollHeight, 140), 520)}px`;
    count.textContent = ta.value.length > 9000 ? `${10000 - ta.value.length} left` : '';
    if (o.draftKey) save(o.draftKey, ta.value);
  };
  ta.addEventListener('input', grow);
  const wrap = (before: string, after = before, fallback = 'text') => {
    const [a, b] = [ta.selectionStart, ta.selectionEnd];
    const sel = ta.value.slice(a, b) || fallback;
    ta.setRangeText(before + sel + after, a, b, 'end');
    ta.setSelectionRange(a + before.length, a + before.length + sel.length);
    ta.focus();
    grow();
  };
  const lines = (prefix: string) => {
    const a = ta.value.lastIndexOf('\n', ta.selectionStart - 1) + 1;
    const b = ta.selectionEnd;
    const block = ta.value.slice(a, b) || 'text';
    ta.setRangeText(block.split('\n').map((l) => prefix + l).join('\n'), a, b, 'end');
    ta.focus();
    grow();
  };
  const tool = (ic: string, label: string, fn: () => void, key?: string) =>
    h('button.cmp-tool', { type: 'button', 'aria-label': label, title: key ? `${label} (${key})` : label, on: { click: fn } }, icon(ic, 18));
  ta.addEventListener('keydown', (e) => {
    if (!(e.metaKey || e.ctrlKey)) return;
    if (e.key === 'b') (e.preventDefault(), wrap('**'));
    if (e.key === 'i') (e.preventDefault(), wrap('_'));
    if (e.key === 'Enter') (e.preventDefault(), ta.form?.requestSubmit());
  });
  const writeB = h('button.cmp-tab', { type: 'button', 'aria-pressed': 'true' }, 'Write');
  const prevB = h('button.cmp-tab', { type: 'button', 'aria-pressed': 'false' }, 'Preview');
  const tools = h('div.cmp-tools', { role: 'toolbar', 'aria-label': 'Formatting' },
    tool('bold', 'Bold', () => wrap('**'), 'Ctrl+B'), tool('italic', 'Italic', () => wrap('_'), 'Ctrl+I'),
    tool('quote', 'Quote', () => lines('> ')), tool('list', 'List', () => lines('- ')), tool('code', 'Code', () => wrap('`')),
    tool('link', 'Link', () => wrap('', '', 'https://')));
  const mode = (p: boolean) => {
    writeB.setAttribute('aria-pressed', String(!p));
    prevB.setAttribute('aria-pressed', String(p));
    preview.hidden = !p;
    ta.hidden = p;
    tools.hidden = p;
    if (p) preview.replaceChildren(ta.value.trim() ? rich(ta.value) : h('p.muted', 'Nothing to preview yet.'));
    else ta.focus();
  };
  writeB.addEventListener('click', () => mode(false));
  prevB.addEventListener('click', () => mode(true));
  const el = h('div.cmp',
    h('div.cmp-bar', h('label.sr', { for: o.id }, o.label), h('div.cmp-tabs', writeB, prevB), tools),
    ta, preview,
    h('div.cmp-foot', h('span.muted', '**bold**  _italic_  > quote  - list'), count));
  requestAnimationFrame(grow);
  return {
    el, ta,
    clear: () => {
      ta.value = '';
      if (o.draftKey) save(o.draftKey, '');
      grow();
    },
    insert: (text: string) => {
      if (ta.hidden) mode(false);
      ta.value = (ta.value.trim() ? ta.value.trimEnd() + '\n\n' : '') + text;
      grow();
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    },
  };
}

// ------------------------------------------------------------------------------------------- layout
function sideAccount(rerender: () => void): HTMLElement {
  const me = community.me();
  if (me) {
    const mine = community.threads(null, 'new').filter((t) => t.author.id === me.id).length;
    return h('section.fm-card.fm-me', avatar(me, '.lg'),
      h('div', h('b', me.name), h('span.muted', `${mine} ${mine === 1 ? 'thread' : 'threads'} started${community.live ? '' : ' (preview)'}`)),
      community.live
        ? h('a.textbtn', { href: '/account' }, 'Your account')
        : h('button.textbtn', { type: 'button', on: { click: () => (community.signOut(), rerender()) } }, 'Sign out'));
  }
  if (community.live) {
    return h('section.fm-card',
      h('h2', 'Join in'),
      h('p.muted', 'A free Hard Graft account lets you post, reply and react.'),
      h('a.btn.red.small.wide', { href: '/signup' }, 'Sign up free'),
      h('button.btn.small.wide', { type: 'button', style: { marginTop: '8px' }, on: { click: toLogin } }, 'Log in'));
  }
  return h('section.fm-card',
    h('h2', 'Join in'),
    h('p.muted', 'Pick a username to post, reply and react.'),
    h('button.btn.red.small.wide', { type: 'button', on: { click: () => signInDialog(rerender) } }, 'Sign in'));
}

function sideBoards(active?: string): HTMLElement {
  const all = community.threads(null, 'active');
  return h('nav.fm-card.fm-boards', { 'aria-label': 'Boards' },
    h('h2', 'Boards'),
    h('a.fm-board', { href: '/community', 'aria-current': active === '' ? 'page' : null }, h('i.all', { 'aria-hidden': 'true' }), h('span', 'All threads'), h('small', String(all.length))),
    GROUPS.map((g) => h('div.fm-group',
      h('h3', g.name),
      g.categories.filter((c) => canRead(community.me(), c)).map((c) => {
        const n = all.filter((t) => t.category === c.id);
        const fresh = n.some(unread);
        return h('a.fm-board', { href: `/community/c/${c.id}`, 'aria-current': active === c.id ? 'page' : null },
          h('i', { style: { background: GROUP_COLOURS[g.name] }, 'aria-hidden': 'true' }),
          h('span', c.name, c.staffOnly ? h('span.sr', ' (team posts only)') : null),
          fresh ? h('b.fm-dot', { title: 'New posts' }, h('span.sr', 'New posts')) : null,
          h('small', String(n.length)));
      }))));
}

function sideRules(): HTMLElement {
  return h('section.fm-card.fm-rules', h('h2', 'House rules'),
    h('ul', h('li', 'Talk about ideas, not each other.'), h('li', 'No hate, threats, doxxing or spam.'), h('li', 'No spoilers in thread titles.')),
    h('a.textbtn', { href: '/community/t/welcome' }, 'Read the full rules'));
}

function layout(head: HTMLElement, main: HTMLElement, side: HTMLElement[]): HTMLElement {
  return h('div.fm', h('div.wrap',
    head,
    h('div.fm-grid', h('div.fm-main', main), h('aside.fm-side', side))));
}

function forumHead(title: string, about: string, crumbs: [string, string][], acts: (HTMLElement | null)[], colour?: string): HTMLElement {
  const el = h('header.fm-head',
    h('nav.crumbs', { 'aria-label': 'Breadcrumb' }, crumbs.flatMap(([label, href], i) => [i ? h('span', { 'aria-hidden': 'true' }, '/') : null, href ? h('a', { href }, label) : h('span', { 'aria-current': 'page' }, label)])),
    h('div.fm-head-row',
      h('div', h('h1', title), about ? h('p.lede', about) : null),
      h('div.fm-head-acts', acts)));
  if (colour) el.style.setProperty('--board', colour);
  return el;
}

function newThreadButton(c: Category | null): HTMLElement | null {
  const me = community.me();
  if (c?.staffOnly && me && !canPostIn(me, c)) return h('span.muted.fm-teamonly', icon('lock', 16), 'Only the team posts here');
  if (me?.blocked) return null;
  const target = c && !c.staffOnly ? c.id : 'general';
  if (!me) return h('button.btn.red.small', { type: 'button', on: { click: () => signInDialog(() => go(`/community/c/${target}/new`)) } }, icon('plus', 18), 'New thread');
  return h('a.btn.red.small', { href: `/community/c/${c && canPostIn(me, c) ? c.id : target}/new` }, icon('plus', 18), 'New thread');
}

// -------------------------------------------------------------------------------------- thread feed
function feedRow(t: Thread, showBoard: boolean): HTMLElement {
  const replies = t.posts.length - 1;
  const reacts = t.posts.reduce((s, p) => s + Object.values(p.reactions).reduce((a, r) => a + r.length, 0), 0);
  const people = [...new Map(t.posts.map((p) => [p.author.id, p.author])).values()].slice(0, 4);
  const last = t.posts[t.posts.length - 1];
  const fresh = unread(t);
  const firstNew = seen[t.id] ? t.posts[seen[t.id]]?.id : null;
  return h('li.fm-row', { class: fresh ? 'unread' : '' },
    h('a.fm-row-link', { href: `/community/t/${t.id}${fresh && firstNew ? `#post-${firstNew}` : ''}` },
      h('span.fm-row-top',
        t.pinned ? h('span.flag', icon('pin', 13), 'Pinned') : null,
        t.locked ? h('span.flag.lock', icon('lock', 13), 'Locked') : null,
        fresh ? h('span.fm-new', seen[t.id] ? `${t.posts.length - seen[t.id]} new` : 'New') : null),
      h('b.fm-row-title', t.title),
      h('span.fm-row-ex', excerpt(t))),
    h('div.fm-row-meta',
      showBoard ? boardChip(category(t.category)) : null,
      h('span.fm-people', { title: people.map((p) => p.name).join(', ') }, people.map((p) => avatar(p, '.sm'))),
      h('span.fm-stat', { title: `${replies} ${replies === 1 ? 'reply' : 'replies'}` }, icon('chat', 15), String(replies), h('span.sr', replies === 1 ? ' reply' : ' replies')),
      reacts ? h('span.fm-stat', { title: `${reacts} reactions` }, h('span', { 'aria-hidden': 'true' }, '\u270a'), String(reacts), h('span.sr', ' reactions')) : null,
      h('span.fm-when', { title: new Date(last.created).toLocaleString('en-GB') }, `${timeAgo(last.created)}${replies ? ` by ${last.author.name}` : ''}`)));
}

function feed(categoryId: string | null, sort: Sort, q: string): HTMLElement {
  const threads = community.threads(categoryId, sort, q);
  if (!threads.length) {
    return h('div.fm-empty', h('b', q ? `Nothing matches \u201c${q}\u201d` : 'No threads here yet'), h('p.muted', q ? 'Try fewer words, or search every board.' : 'Be the first: start a thread.'));
  }
  return h('ul.fm-feed', threads.map((t) => feedRow(t, !categoryId)));
}

function feedControls(sort: Sort, q: string, onSort: (s: Sort) => void, onQ: (q: string) => void, placeholder: string): HTMLElement {
  const tabs = h('div.fm-tabs', { role: 'group', 'aria-label': 'Sort threads' }, (['active', 'new', 'top'] as Sort[]).map((s) =>
    h('button.fm-tab', { type: 'button', 'aria-pressed': String(s === sort), on: { click: () => onSort(s) } }, s === 'active' ? 'Latest' : s === 'new' ? 'New' : 'Top')));
  const input = h('input', { type: 'search', value: q, placeholder, 'aria-label': placeholder, autocomplete: 'off' }) as HTMLInputElement;
  let t = 0;
  input.addEventListener('input', () => (clearTimeout(t), (t = setTimeout(() => onQ(input.value.trim()), 200))));
  return h('div.fm-controls', tabs, h('label.fm-search', icon('search', 18), input));
}

// --------------------------------------------------------------------------------------------- index
export function communityPage(): Page {
  return boardView(null);
}

export function categoryPage(id: string): Page {
  if (id === 'all') return boardView(null);
  const c = category(id);
  if (!c) return missing('That board doesn\u2019t exist.');
  return boardView(c);
}

function boardView(c: Category | null): Page {
  const params = new URLSearchParams(location.search);
  let sort = (params.get('sort') as Sort) || 'active';
  let q = params.get('q') ?? '';
  const root = h('div');
  const listBox = h('div');
  const base = c ? `/community/c/${c.id}` : '/community';
  const sync = () => {
    const p = new URLSearchParams();
    if (sort !== 'active') p.set('sort', sort);
    if (q) p.set('q', q);
    history.replaceState(null, '', base + (p.size ? `?${p}` : ''));
  };
  const drawList = () => listBox.replaceChildren(feed(c?.id ?? null, sort, q));
  const render = () => {
    const controls = feedControls(sort, q,
      (s) => (sort = s, sync(), render()),
      (v) => (q = v, sync(), drawList()),
      c ? `Search ${c.name}` : 'Search the forum');
    drawList();
    root.replaceChildren(layout(
      forumHead(c ? c.name : 'Community', c ? c.about : 'Ask questions, share what you\u2019ve found, report bugs and help us decide what to build next.',
        c ? [['Community', '/community'], [c.group, '']] : [['Home', '/'], ['Community', '']], [newThreadButton(c)], c ? GROUP_COLOURS[c.group] : undefined),
      h('div', previewNote(), controls, listBox),
      [sideAccount(render), sideBoards(c?.id ?? ''), sideRules()]));
  };
  render();
  const off = community.changed.on(render);
  return {
    el: root,
    meta: c ? { title: `${c.name} | Community`, description: c.about } : META,
    dispose: off,
  };
}

// -------------------------------------------------------------------------------------------- thread
export function threadPage(id: string): Page {
  const t0 = community.thread(id);
  if (!t0 && community.loading(id)) return waiting(id);
  if (!t0) return missing(community.live ? 'That thread doesn\u2019t exist, or it was taken down.' : 'That thread doesn\u2019t exist, or it was posted in another browser while the forum is in preview.');
  const c = category(t0.category)!;
  const root = h('div');
  let reply: Composer | null = null;
  let editing: string | null = null;

  const render = () => {
    const t = community.thread(id);
    if (!t) return go(`/community/c/${c.id}`, true);
    const me = community.me();
    const staff = canModerate(me);
    const replies = t.posts.length - 1;
    const people = [...new Map(t.posts.map((p) => [p.author.id, p.author])).values()];
    const firstNew = seen[t.id] != null && seen[t.id] < t.posts.length ? t.posts[seen[t.id]]?.id : null;
    reply = null;

    const posts = h('ol.fm-posts', t.posts.map((p, i) => h('li',
      firstNew === p.id ? h('div.fm-newline', h('span', 'New since you last looked')) : null,
      postView(t, p, i === 0, me, staff, editing === p.id, {
        quote: (text) => {
          if (!me) return signInDialog(render);
          if (!reply) return;
          reply.insert(text);
          reply.el.scrollIntoView({ block: 'center' });
        },
        edit: (on) => (editing = on ? p.id : null, render()),
      }))));

    root.replaceChildren(layout(
      forumHead(t.title, '', [['Community', '/community'], [c.name, `/community/c/${c.id}`]], [
        t.locked ? h('span.flag.lock', icon('lock', 14), 'Locked') : null,
        staff ? h('button.btn.small', { type: 'button', on: { click: () => guard(() => community.setPinned(t.id, !t.pinned)) } }, t.pinned ? 'Unpin' : 'Pin') : null,
        staff ? h('button.btn.small', { type: 'button', on: { click: () => guard(() => community.setLocked(t.id, !t.locked)) } }, t.locked ? 'Unlock' : 'Lock') : null,
      ], GROUP_COLOURS[c.group]),
      h('div', previewNote(), posts, replyBox(t, me, render)),
      [
        h('section.fm-card.fm-info',
          h('h2', 'About this thread'),
          h('dl',
            h('dt', 'Board'), h('dd', boardChip(c)),
            h('dt', 'Started'), h('dd', `${timeAgo(t.created)} by ${t.author.name}`),
            h('dt', 'Replies'), h('dd', String(replies)),
            h('dt', 'Last post'), h('dd', timeAgo(t.lastActive))),
          h('div.fm-people.big', { title: people.map((p) => p.name).join(', ') }, people.slice(0, 8).map((p) => avatar(p, '.sm'))),
          h('div.fm-info-acts',
            t.locked ? null : h('a.btn.red.small.wide', { href: '#reply-box' }, icon('reply', 18), 'Reply'),
            h('button.btn.small.wide', { type: 'button', on: { click: () => copy(`/community/t/${t.id}`) } }, icon('share', 18), 'Copy link'),
            h('a.textbtn', { href: `/community/c/${c.id}` }, `More in ${c.name}`))),
        sideAccount(render),
      ]));
    markSeen(t);
  };

  function replyBox(t: Thread, me: User | null, rerender: () => void): HTMLElement {
    if (t.locked) return h('div.fm-replybox', { id: 'reply-box' }, h('p.muted', icon('lock', 16), ' This thread is locked. No more replies.'));
    if (!me) return h('div.fm-replybox.signin', { id: 'reply-box' }, h('b', 'Want to reply?'), h('p.muted', community.live ? 'Log in, or make a free account.' : 'Pick a username and you\u2019re in.'), h('button.btn.red.small', { type: 'button', on: { click: () => signInDialog(rerender) } }, community.live ? 'Log in to reply' : 'Sign in to reply'));
    if (me.blocked) return h('div.fm-replybox', { id: 'reply-box' }, h('p.muted', icon('lock', 16), ' ', me.blocked));
    const cmp = composer({ id: 'reply', label: 'Your reply', placeholder: 'Write a reply\u2026', draftKey: `forum.draft.${t.id}` });
    reply = cmp;
    const err = h('p.err', { role: 'alert' });
    return h('form.fm-replybox', { id: 'reply-box', on: { submit: (e: Event) => {
      e.preventDefault();
      if (cmp.ta.value.trim().length < 2) return void (err.textContent = 'Write a reply first.');
      guard(async () => {
        const text = cmp.ta.value;
        const p = await community.reply(t.id, text);
        cmp.clear();
        toast('Reply posted');
        requestAnimationFrame(() => document.getElementById(`post-${p.id}`)?.scrollIntoView({ block: 'center' }));
      });
    } } },
      h('div.fm-replyhead', avatar(me), h('span', 'Replying as ', h('b', me.name))),
      cmp.el, err,
      h('div.fm-replyacts', h('span.muted.fm-hint', 'Ctrl + Enter to post'), h('button.btn.red.small', { type: 'submit' }, 'Post reply')));
  }

  render();
  const off = community.changed.on(render);
  // Arriving at a #post link (from "3 new" in the feed, or a shared link) lands on that post.
  requestAnimationFrame(() => location.hash && document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: 'start' }));
  return {
    el: root,
    meta: { title: `${t0.title} | Community`, description: t0.posts[0].body.slice(0, 150) },
    dispose: off,
  };
}

interface PostActs {
  quote: (text: string) => void;
  edit: (on: boolean) => void;
}

function postView(t: Thread, p: Post, first: boolean, me: User | null, staff: boolean, editing: boolean, acts: PostActs): HTMLElement {
  const mine = !!me && p.author.id === me.id;
  const gone = p.removed || p.deleted;
  let body: HTMLElement;
  if (p.removed) body = h('p.fm-gone', 'Removed by a moderator.');
  else if (p.deleted) body = h('p.fm-gone', 'Deleted by its author.');
  else if (editing) {
    const cmp = composer({ id: `edit-${p.id}`, label: 'Edit your post', placeholder: '', value: p.body });
    body = h('form.fm-edit', { on: { submit: (e: Event) => {
      e.preventDefault();
      guard(async () => (await community.editPost(t.id, p.id, cmp.ta.value), toast('Saved'), acts.edit(false)));
    } } }, cmp.el, h('div.fm-replyacts', h('button.btn.small', { type: 'button', on: { click: () => acts.edit(false) } }, 'Cancel'), h('button.btn.red.small', { type: 'submit' }, 'Save')));
    requestAnimationFrame(() => cmp.ta.focus());
  } else body = rich(p.body);

  const more: ([string, () => void] | null)[] = [];
  if (!gone) {
    more.push(['Copy link to post', () => copy(`/community/t/${t.id}#post-${p.id}`)]);
    if (mine) more.push(['Edit', () => acts.edit(true)], ['Delete', async () => {
      if (!(await confirmBox('Delete this post?', first && t.posts.length === 1 ? 'Your thread goes with it.' : 'It\u2019s replaced with a note saying you deleted it.', 'Delete'))) return;
      guard(async () => (await community.deletePost(t.id, p.id), toast('Deleted')));
    }]);
    if (!mine && p.author.role !== 'official') more.push(['Report', () => reportDialog(t, p)]);
    if (staff) more.push(['Remove (moderator)', async () => {
      if (await confirmBox('Remove this post?', 'It\u2019s replaced with a note saying a moderator removed it.', 'Remove')) guard(() => community.removePost(t.id, p.id));
    }]);
  }
  const moreB = more.length ? h('button.icon-btn.fm-more', { type: 'button', 'aria-label': 'More options for this post', 'aria-haspopup': 'menu', on: { click: (e: MouseEvent) => menu(e.currentTarget as HTMLElement, more) } }, icon('more', 18)) : null;

  return h('article.fm-post', { id: `post-${p.id}`, class: [first ? 'op' : '', p.author.role === 'official' ? 'team' : '', mine ? 'mine' : ''].join(' '), 'aria-label': `${first ? 'Post' : 'Reply'} by ${p.author.name}` },
    h('div.fm-post-side', avatar(p.author, '.lg')),
    h('div.fm-post-main',
      h('header.fm-post-head',
        h('b', p.author.name), roleTag(p.author), mine ? h('span.you', 'You') : null,
        h('a.fm-time', { href: `#post-${p.id}`, title: new Date(p.created).toLocaleString('en-GB') }, timeAgo(p.created)),
        p.edited && !gone ? h('span.muted.fm-edited', { title: `Edited ${new Date(p.edited).toLocaleString('en-GB')}` }, 'edited') : null,
        moreB),
      body,
      gone || editing ? null : h('footer.fm-post-acts',
        REACTIONS.map((r) => {
          const n = p.reactions[r.id].length;
          const on = !!me && p.reactions[r.id].includes(me.id);
          return h('button.react', { type: 'button', 'aria-pressed': String(on), 'aria-label': `${r.label}${n ? `, ${n}` : ''}`, title: r.label, on: { click: () => {
            if (!me) return signInDialog(() => guard(() => community.react(t.id, p.id, r.id)));
            guard(() => community.react(t.id, p.id, r.id));
          } } }, h('span', { 'aria-hidden': 'true' }, r.glyph), n ? String(n) : null);
        }),
        t.locked ? null : h('button.fm-act', { type: 'button', on: { click: () => acts.quote(`> **${p.author.name}** wrote:\n${p.body.split('\n').filter((l) => !l.startsWith('>')).map((l) => `> ${l}`).join('\n')}\n\n`) } }, icon('quote', 16), 'Quote'),
        t.locked ? null : h('a.fm-act', { href: '#reply-box', on: { click: () => requestAnimationFrame(() => (document.getElementById('reply') as HTMLTextAreaElement | null)?.focus()) } }, icon('reply', 16), 'Reply'))));
}

function menu(anchor: HTMLElement, items: ([string, () => void] | null)[]): void {
  document.querySelectorAll('.menu').forEach((m) => m.remove());
  const m = h('div.menu', { role: 'menu' }, items.map((it) => it ? h('button', { type: 'button', role: 'menuitem', on: { click: () => (m.remove(), it[1]()) } }, it[0]) : h('hr')));
  document.body.append(m);
  const r = anchor.getBoundingClientRect();
  m.style.left = `${Math.max(8, Math.min(innerWidth - m.offsetWidth - 8, r.right - m.offsetWidth))}px`;
  m.style.top = `${r.bottom + m.offsetHeight + 8 > innerHeight ? Math.max(8, r.top - m.offsetHeight - 4) : r.bottom + 4}px`;
  (m.querySelector('button') as HTMLButtonElement | null)?.focus();
  m.addEventListener('keydown', (e) => e.key === 'Escape' && (m.remove(), anchor.focus()));
  setTimeout(() => document.addEventListener('click', function off(e) {
    if (!m.contains(e.target as Node)) (m.remove(), document.removeEventListener('click', off));
  }), 0);
}

async function copy(path: string): Promise<void> {
  const url = new URL(path, location.origin).href;
  try {
    await navigator.clipboard.writeText(url);
    toast('Link copied');
  } catch {
    toast(url);
  }
}

function reportDialog(t: Thread, p: Post): void {
  if (!community.me()) return signInDialog(() => reportDialog(t, p));
  const dlg = h('dialog.dialog', { 'aria-labelledby': 'rp-title' }) as HTMLDialogElement;
  const reasons = ['Spam', 'Abuse or harassment', 'Hate speech', 'Spoilers', 'Something else'];
  const sel = h('select', { id: 'rp-reason', name: 'reason' }, reasons.map((r) => h('option', r))) as HTMLSelectElement;
  const more = h('textarea', { id: 'rp-more', name: 'more', maxlength: '500', style: { minHeight: '90px' } }) as HTMLTextAreaElement;
  dlg.append(h('form', { method: 'dialog', on: { submit: () => {
    guard(async () => {
      await community.report(t.id, p.id, `${sel.value}${more.value ? ': ' + more.value : ''}`);
      toast(community.live ? 'Reported. A moderator will look at it.' : 'Report saved. In preview it stays in this browser.');
    });
  } } },
    h('h2', { id: 'rp-title' }, 'Report this post'),
    h('div.field', h('label', { for: 'rp-reason' }, 'What\u2019s wrong with it?'), sel),
    h('div.field', h('label', { for: 'rp-more' }, 'Anything else (optional)'), more),
    h('div.acts', h('button.btn.small', { type: 'button', on: { click: () => dlg.close() } }, 'Cancel'), h('button.btn.red.small', { type: 'submit' }, 'Send report'))));
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
}

// ---------------------------------------------------------------------------------------- new thread
const TIPS: Record<string, string[]> = {
  bugs: ['What happened, and what you expected instead.', 'The steps to make it happen again.', 'Your device and browser (e.g. iPhone 15, Safari).'],
  suggestions: ['One idea per thread makes it easier to discuss.', 'Say why it would make the game better.'],
  features: ['One feature per thread, please.', 'Search first: someone may have asked already.'],
  introductions: ['Who you are and where you\u2019re from.', 'How you found Hard Graft.', 'Your favourite song on Spliffify.'],
};

export function newThreadPage(id: string): Page {
  const c0 = category(id);
  if (!c0) return missing('That board doesn\u2019t exist.');
  const root = h('div');
  const render = () => {
    const me = community.me();
    const head = forumHead('Start a thread', '', [['Community', '/community'], [c0.name, `/community/c/${c0.id}`], ['New thread', '']], [], GROUP_COLOURS[c0.group]);
    if (!me) {
      root.replaceChildren(layout(head, h('div.fm-replybox.signin', h('b', community.live ? 'Log in to start a thread' : 'Sign in to start a thread'), h('p.muted', community.live ? 'Log in, or make a free account.' : 'Pick a username and you\u2019re in.'), h('button.btn.red.small', { type: 'button', on: { click: () => signInDialog(render) } }, community.live ? 'Log in' : 'Sign in')), [sideRules()]));
      return;
    }
    if (me.blocked) {
      root.replaceChildren(layout(head, h('div.fm-replybox', h('p.muted', icon('lock', 16), ' ', me.blocked)), [sideRules()]));
      return;
    }
    const boards = CATEGORIES.filter((x) => canPostIn(me, x));
    const start = canPostIn(me, c0) ? c0.id : 'general';
    const boardSel = h('select', { id: 'nt-board', name: 'board' }, GROUPS.map((g) => {
      const opts = g.categories.filter((x) => boards.includes(x));
      return opts.length ? h('optgroup', { label: g.name }, opts.map((x) => h('option', { value: x.id, selected: x.id === start }, x.name))) : null;
    })) as HTMLSelectElement;
    const title = h('input', { id: 'nt-title', name: 'title', maxlength: '120', placeholder: 'What\u2019s it about?', autocomplete: 'off' }) as HTMLInputElement;
    title.value = load<string>('forum.draft.title', '');
    title.addEventListener('input', () => save('forum.draft.title', title.value));
    const cmp = composer({ id: 'nt-body', label: 'Your post', placeholder: 'Say what you want to say. You can preview it before posting.', draftKey: 'forum.draft.new' });
    const err = h('p.err', { role: 'alert' });
    const tips = h('section.fm-card.fm-tips');
    const drawTips = () => {
      const b = category(boardSel.value)!;
      tips.replaceChildren(h('h2', `Posting in ${b.name}`), h('p.muted', b.about), TIPS[b.id] ? h('ul', TIPS[b.id].map((x) => h('li', x))) : '');
    };
    boardSel.addEventListener('change', drawTips);
    drawTips();
    const form = h('form.fm-new', { on: { submit: (e: Event) => {
      e.preventDefault();
      if (title.value.trim().length < 6) return void (err.textContent = 'Give the thread a title of at least 6 characters.', title.focus());
      if (cmp.ta.value.trim().length < 10) return void (err.textContent = 'Write at least a sentence.', cmp.ta.focus());
      guard(async () => {
        const text = cmp.ta.value;
        const t = await community.createThread(boardSel.value, title.value, text);
        cmp.clear();
        save('forum.draft.title', '');
        markSeen(t);
        toast('Thread posted');
        go(`/community/t/${t.id}`, true);
      });
    } } },
      h('div.fm-new-row',
        h('div.field', h('label', { for: 'nt-board' }, 'Board'), boardSel),
        h('div.field.grow', h('label', { for: 'nt-title' }, 'Title'), title)),
      h('div.field', h('span.label', 'Post'), cmp.el),
      err,
      h('div.fm-replyacts', h('a.textbtn', { href: `/community/c/${c0.id}` }, 'Cancel'), h('button.btn.red', { type: 'submit' }, 'Post thread')));
    root.replaceChildren(layout(head, h('div', previewNote(), form), [tips, sideRules()]));
    if (!title.value) requestAnimationFrame(() => title.focus());
  };
  render();
  // Signing in elsewhere redraws the page; nothing else may wipe a half-written post.
  const off = community.changed.on(() => !document.querySelector('.fm-new') && render());
  return { el: root, meta: { title: `New thread | ${c0.name}`, description: c0.about }, dispose: off };
}

/** Runs a forum action and says plainly what went wrong if it didn't work. Ignores presses while one is running. */
let busy = false;
async function guard(fn: () => unknown): Promise<void> {
  if (busy) return;
  busy = true;
  try {
    await fn();
  } catch (e) {
    toast((e as Error).message);
  } finally {
    busy = false;
  }
}

/** A thread that's still on its way from the forum: shows a holding page, then the thread once it lands. */
function waiting(id: string): Page {
  const el = layout(forumHead('Loading the thread\u2026', '', [['Community', '/community']], []), h('p.muted', { role: 'status' }, 'One moment.'), []);
  const off = community.changed.on(() => {
    if (community.loading(id)) return;
    off();
    if (location.pathname === `/community/t/${id}`) go(location.pathname + location.hash, true);
  });
  return { el, meta: { title: 'Community', description: META.description }, dispose: off };
}

function missing(text: string): Page {
  return {
    el: layout(forumHead('Not here', text, [['Community', '/community']], []), h('a.btn', { href: '/community' }, 'Back to the Community'), [sideBoards()]),
    meta: { title: 'Not found | Community', description: text },
  };
}

// -------------------------------------------------------------------------------------------- join
/** Join: the site's primary action. Pick a name, then say hello in Introductions. */
export function joinPage(): Page {
  if (community.live) {
    queueMicrotask(() => go('/signup', true));
    return { el: h('div'), meta: { title: 'Sign up', description: 'Make a free Hard Graft account.' } };
  }
  const root = h('div');
  const render = () => {
    const me = community.me();
    const head = forumHead('Join the community', 'Players, listeners and the team, in one place.', [['Home', '/'], ['Join', '']], []);
    if (me) {
      root.replaceChildren(layout(head, h('div',
        h('div.fm-card.fm-me', avatar(me, '.lg'), h('div', h('b', `You\u2019re in, ${me.name}`), h('span.muted', community.live ? 'Welcome.' : 'Preview account, kept in this browser.'))),
        h('div.controls-row', { style: { marginTop: '20px' } }, h('a.btn.red', { href: '/community/c/introductions/new' }, 'Say hello'), h('a.btn', { href: '/community' }, 'Go to the forum')),
        previewNote()), [sideBoards(), sideRules()]));
      return;
    }
    const input = h('input', { id: 'join-name', name: 'name', required: true, minlength: '3', maxlength: '20', autocomplete: 'username', placeholder: 'e.g. TannerRoadTerry' }) as HTMLInputElement;
    const err = h('p.err', { id: 'join-err', role: 'alert' });
    const form = h('form.fm-card.fm-join', { on: { submit: (e: Event) => {
      e.preventDefault();
      const problem = validName(input.value);
      if (problem) {
        err.textContent = problem;
        input.setAttribute('aria-invalid', 'true');
        input.setAttribute('aria-describedby', 'join-err');
        input.focus();
        return;
      }
      community.signIn(input.value);
      toast(`Welcome, ${input.value.trim()}. Say hello to everyone.`);
      go('/community/c/introductions/new');
    } } },
      h('div.field', h('label', { for: 'join-name' }, 'Pick a username'), input, h('span.hint', '3 to 20 letters, numbers, dots, dashes or underscores.'), err),
      h('button.btn.red.wide', { type: 'submit' }, 'Join the community'));
    root.replaceChildren(layout(head, h('div',
      h('ul.fm-why',
        h('li', h('b', 'Talk to players'), h('span', 'Tactics, builds, side streets and stashes. Ask a question, share a tip or start a debate.')),
        h('li', h('b', 'Shape the game'), h('span', 'Your ideas, feature requests and bug reports go straight to the team.')),
        h('li', h('b', 'Hear it first'), h('span', 'Be first to hear about updates, new music and new episodes.'))),
      form, previewNote()), [sideRules()]));
  };
  render();
  const off = community.changed.on(render);
  return {
    el: root,
    meta: { title: 'Join the community', description: 'Join the Hard Graft community: talk to players, shape the game and hear it first.' },
    dispose: off,
  };
}
