/** The Community forum: boards, threads, replies, reactions, reporting. Data goes through community/store.ts. */
import {
  canModerate, canPostIn, category, CATEGORIES, community, GROUPS, REACTIONS, validName,
  type Post, type Sort, type Thread, type User,
} from '../community/store.js';
import { h, icon, timeAgo, toast } from '../lib/dom.js';
import { go, type Page } from '../lib/router.js';
import { confirmBox, pageHead } from './shared.js';

const META = { title: 'Community', description: 'The Hard Graft community forum: gameplay, tips, feedback, bug reports and Hard Graft Online.' };

// -------------------------------------------------------------------------------------------- pieces
function avatar(u: User, lg = false): HTMLElement {
  return h(`span.avatar.a${u.avatar}${lg ? '.lg' : ''}`, { 'aria-hidden': 'true' }, u.name[0]);
}

function roleTag(u: User): HTMLElement | null {
  if (u.role === 'member') return null;
  return h('span.role', u.role === 'official' ? 'Official' : u.role === 'admin' ? 'Admin' : 'Moderator');
}

function previewNote(): HTMLElement | null {
  if (community.live) return null;
  return h('div.note', { role: 'note' }, icon('lock', 20),
    h('p', h('b', 'Preview mode. '), 'Accounts aren\u2019t live yet, so anything you post is kept in this browser only and nobody else can see it. The official posts are real.'));
}

/** Sign-in bar: the preview signs you in by name only, as an ordinary member. */
function accountBar(onChange: () => void): HTMLElement {
  const me = community.me();
  if (me) {
    return h('div.who', avatar(me), h('span', 'Signed in as ', h('b', me.name), community.live ? null : ' (preview)'),
      h('button.textbtn', { type: 'button', on: { click: () => (community.signOut(), onChange()) } }, 'Sign out'));
  }
  return h('div.who', h('span.muted', 'Sign in to post, reply and react.'), h('button.btn.small', { type: 'button', on: { click: () => signInDialog(onChange) } }, 'Sign in'));
}

export function signInDialog(after: () => void): void {
  const input = h('input', { id: 'si-name', name: 'name', required: true, minlength: '3', maxlength: '20', autocomplete: 'username' }) as HTMLInputElement;
  const err = h('p.err', { id: 'si-err', role: 'alert' });
  const dlg = h('dialog.dialog', { 'aria-labelledby': 'si-title' }) as HTMLDialogElement;
  const form = h('form', { method: 'dialog' },
    h('h2', { id: 'si-title' }, 'Pick a username'),
    h('p.muted', community.live ? 'Sign in to your Hard Graft account.' : 'In preview there\u2019s no password: your name is kept in this browser so you can try the forum. Real accounts come with the backend.'),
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

function paragraphs(text: string): HTMLElement[] {
  return text.split(/\n{2,}/).map((para) => {
    const p = h('p');
    // Links only to this site's own pages; everything else is plain text.
    para.split(/(\/(?:news|community|radio|game|online|store)\/[\w-]+)/g).forEach((part, i) => {
      if (i % 2) p.append(h('a', { href: part }, part));
      else part.split('\n').forEach((line, j) => (j && p.append(h('br')), p.append(line)));
    });
    return p;
  });
}

// --------------------------------------------------------------------------------------------- index
export function communityPage(): Page {
  const body = h('div');
  const render = () => {
    const threads = community.threads(null, 'active');
    body.replaceChildren(
      h('div.wrap',
        previewNote(),
        h('div.forum-bar', accountBar(render),
          h('form.controls-row', { role: 'search', on: { submit: (e: Event) => {
            e.preventDefault();
            const q = ((e.target as HTMLFormElement).elements.namedItem('q') as HTMLInputElement).value.trim();
            if (q) go(`/community/c/all?q=${encodeURIComponent(q)}`);
          } } }, h('input.search-input', { name: 'q', type: 'search', placeholder: 'Search the forum', 'aria-label': 'Search the forum' }), h('button.btn.small', { type: 'submit' }, 'Search'))),
        h('div.forum-groups', { style: { paddingBottom: 'var(--sec)' } }, GROUPS.map((g) => h('section.forum-group', { 'aria-labelledby': `g-${g.name}` },
          h('h2', { id: `g-${g.name}` }, g.name),
          h('ul.cat-list', g.categories.map((c) => {
            const list = threads.filter((t) => t.category === c.id);
            const last = list.slice().sort((a, b) => b.lastActive - a.lastActive)[0];
            return h('li.cat',
              h('div', h('a.cat-name', { href: `/community/c/${c.id}` }, c.name), c.staffOnly ? h('span.lock-note', icon('lock', 12), 'Team posts') : null, h('p', c.about)),
              h('span.cat-count', h('b', String(list.length)), list.length === 1 ? 'thread' : 'threads'),
              h('div.cat-last', last ? [h('a', { href: `/community/t/${last.id}` }, last.title), h('span', `${timeAgo(last.lastActive)} by ${last.posts[last.posts.length - 1].author.name}`)] : h('span', 'No threads yet')));
          })),
        ))),
      ),
    );
  };
  render();
  const off = community.changed.on(render);
  return { el: h('div', pageHead('Community', 'Talk tactics, share finds, report bugs and help shape the game.', 2), body), meta: META, dispose: off };
}

// ------------------------------------------------------------------------------------------ category
export function categoryPage(id: string): Page {
  const all = id === 'all';
  const c = all ? null : category(id);
  if (!all && !c) return missing('That board doesn\u2019t exist.');
  const params = new URLSearchParams(location.search);
  let sort = (params.get('sort') as Sort) || 'active';
  let q = params.get('q') ?? '';
  const body = h('div.wrap', { style: { paddingBottom: 'var(--sec)' } });
  const searchBox = h('input.search-input', { type: 'search', value: q, placeholder: all ? 'Search every board' : `Search ${c!.name}`, 'aria-label': 'Search threads' }) as HTMLInputElement;
  let timer = 0;
  searchBox.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      q = searchBox.value;
      sync();
      renderList();
    }, 200);
  });
  const sync = () => {
    const p = new URLSearchParams();
    if (sort !== 'active') p.set('sort', sort);
    if (q) p.set('q', q);
    history.replaceState(null, '', `/community/c/${id}${p.size ? '?' + p : ''}`);
  };
  const list = h('div');
  const sortChips = h('div.chips', { role: 'group', 'aria-label': 'Sort threads' }, (['active', 'new', 'top'] as Sort[]).map((s) =>
    h('button.chip', { type: 'button', 'aria-pressed': String(s === sort), on: { click: (e: Event) => {
      sort = s;
      sortChips.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
      sync();
      renderList();
    } } }, s === 'active' ? 'Latest activity' : s === 'new' ? 'Newest' : 'Most reacted')));

  function renderList(): void {
    const threads = community.threads(all ? null : id, sort, q);
    list.replaceChildren(threads.length
      ? h('ul.thread-list', threads.map((t) => threadRow(t, all)))
      : h('div.empty', h('p', q ? `No threads match \u201c${q}\u201d.` : 'No threads here yet. Start the first one.')));
  }

  const render = () => {
    const me = community.me();
    const canStart = c && canPostIn(me, c);
    body.replaceChildren(
      previewNote() ?? '',
      h('div.forum-bar', accountBar(render),
        c ? (canStart ? h('a.btn.red.small', { href: `/community/c/${id}/new` }, icon('plus', 16), 'New thread')
          : c.staffOnly ? h('span.muted', 'Only the team posts here.')
          : h('button.btn.red.small', { type: 'button', on: { click: () => signInDialog(() => go(`/community/c/${id}/new`)) } }, icon('plus', 16), 'New thread')) : null),
      h('div.forum-bar', { style: { borderBottom: 0, paddingTop: 0 } }, sortChips, searchBox),
      list,
    );
    renderList();
  };
  render();
  const off = community.changed.on(render);
  const title = all ? 'Search the forum' : c!.name;
  return {
    el: h('div', pageHead(title, all ? '' : c!.about, 2, [['Community', '/community'], [all ? 'Search' : c!.group, '']]), body),
    meta: { title: `${title} | Community`, description: all ? META.description : c!.about },
    dispose: off,
  };
}

function threadRow(t: Thread, showCat: boolean): HTMLElement {
  const replies = t.posts.length - 1;
  const last = t.posts[t.posts.length - 1];
  return h('li.thread-row',
    avatar(t.author, true),
    h('div',
      h('div', t.pinned ? h('span.flag', icon('pin', 12), 'Pinned') : null, t.locked ? h('span.flag.lock', icon('lock', 12), 'Locked') : null),
      h('a.t', { href: `/community/t/${t.id}` }, t.title),
      h('div.meta', 'by ', h('b', t.author.name), roleTag(t.author), ` / ${timeAgo(t.created)}`, showCat ? [' / ', h('a', { href: `/community/c/${t.category}` }, category(t.category)?.name ?? '')] : null)),
    h('span.num', h('b', String(replies)), replies === 1 ? 'reply' : 'replies'),
    h('span.num.last', timeAgo(last.created), h('br'), last.author.name),
  );
}

// -------------------------------------------------------------------------------------------- thread
export function threadPage(id: string): Page {
  const t0 = community.thread(id);
  if (!t0) return missing('That thread doesn\u2019t exist, or it was posted in another browser while the forum is in preview.');
  const c = category(t0.category)!;
  const body = h('div.wrap', { style: { paddingBottom: 'var(--sec)', maxWidth: 'calc(980px + 2 * var(--gut))' } });

  const render = () => {
    const t = community.thread(id)!;
    const me = community.me();
    const staff = canModerate(me);
    body.replaceChildren(
      previewNote() ?? '',
      h('div.forum-bar', accountBar(render),
        staff ? h('div.controls-row',
          h('button.btn.small', { type: 'button', on: { click: () => guard(() => community.setPinned(t.id, !t.pinned)) } }, t.pinned ? 'Unpin' : 'Pin'),
          h('button.btn.small', { type: 'button', on: { click: () => guard(() => community.setLocked(t.id, !t.locked)) } }, t.locked ? 'Unlock' : 'Lock')) : null),
      h('div', t.posts.map((p, i) => post(t, p, i === 0, me, staff))),
      replyBox(t, me, render),
    );
  };
  render();
  const off = community.changed.on(render);
  return {
    el: h('div', pageHead(t0.title, '', 2, [['Community', '/community'], [c.name, `/community/c/${c.id}`]]), body),
    meta: { title: `${t0.title} | Community`, description: t0.posts[0].body.slice(0, 150) },
    dispose: off,
  };
}

function post(t: Thread, p: Post, first: boolean, me: User | null, staff: boolean): HTMLElement {
  return h('article.post', { id: `post-${p.id}`, 'aria-label': `${first ? 'Post' : 'Reply'} by ${p.author.name}` },
    avatar(p.author, true),
    h('div',
      h('div.post-head', h('b', p.author.name), roleTag(p.author), h('time', { datetime: new Date(p.created).toISOString() }, timeAgo(p.created))),
      h('div.post-body', p.removed ? h('p.removed', 'This post was removed by a moderator.') : paragraphs(p.body)),
      p.removed ? null : h('div.post-acts',
        REACTIONS.map((r) => {
          const n = p.reactions[r.id].length;
          const mine = !!me && p.reactions[r.id].includes(me.id);
          return h('button.react', { type: 'button', 'aria-pressed': String(mine), 'aria-label': `${r.label}: ${n}`, on: { click: () => {
            if (!me) return signInDialog(() => community.react(t.id, p.id, r.id));
            community.react(t.id, p.id, r.id);
          } } }, h('span', { 'aria-hidden': 'true' }, r.glyph), String(n));
        }),
        p.author.id !== me?.id && p.author.role !== 'official' ? h('button.textbtn', { type: 'button', style: { marginLeft: 'auto' }, on: { click: () => reportDialog(t, p) } }, icon('flag', 14), ' Report') : null,
        staff ? h('button.textbtn', { type: 'button', on: { click: async () => (await confirmBox('Remove this post?', 'It\u2019s replaced with a note saying a moderator removed it.', 'Remove post')) && guard(() => community.removePost(t.id, p.id)) } }, 'Remove') : null,
      ),
    ),
  );
}

function replyBox(t: Thread, me: User | null, rerender: () => void): HTMLElement {
  if (t.locked) return h('div.reply-box', h('p.muted', icon('lock', 16), ' This thread is locked. No more replies.'));
  if (!me) return h('div.reply-box', h('p', 'Sign in to reply.'), h('button.btn.small', { type: 'button', on: { click: () => signInDialog(rerender) } }, 'Sign in'));
  const ta = h('textarea', { id: 'reply', name: 'reply', required: true, maxlength: '10000', placeholder: 'Write your reply' }) as HTMLTextAreaElement;
  const err = h('p.err', { role: 'alert' });
  return h('form.reply-box', { on: { submit: (e: Event) => {
    e.preventDefault();
    if (ta.value.trim().length < 2) return void (err.textContent = 'Write a reply first.');
    guard(() => {
      const p = community.reply(t.id, ta.value);
      toast('Reply posted');
      requestAnimationFrame(() => document.getElementById(`post-${p.id}`)?.scrollIntoView({ block: 'center' }));
    });
  } } },
    h('div.field', h('label', { for: 'reply' }, 'Reply'), ta, err),
    h('button.btn.red', { type: 'submit' }, 'Post reply'));
}

function reportDialog(t: Thread, p: Post): void {
  if (!community.me()) return signInDialog(() => reportDialog(t, p));
  const dlg = h('dialog.dialog', { 'aria-labelledby': 'rp-title' }) as HTMLDialogElement;
  const reasons = ['Spam', 'Abuse or harassment', 'Hate speech', 'Spoilers', 'Something else'];
  const sel = h('select', { id: 'rp-reason', name: 'reason' }, reasons.map((r) => h('option', r))) as HTMLSelectElement;
  const more = h('textarea', { id: 'rp-more', name: 'more', maxlength: '500', style: { minHeight: '90px' } }) as HTMLTextAreaElement;
  dlg.append(h('form', { method: 'dialog', on: { submit: () => {
    community.report(t.id, p.id, `${sel.value}${more.value ? ': ' + more.value : ''}`);
    toast(community.live ? 'Reported. A moderator will look at it.' : 'Report saved. In preview it stays in this browser.');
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
export function newThreadPage(id: string): Page {
  const c = category(id);
  if (!c) return missing('That board doesn\u2019t exist.');
  const body = h('div.wrap', { style: { paddingBottom: 'var(--sec)', maxWidth: 'calc(820px + 2 * var(--gut))' } });
  const render = () => {
    const me = community.me();
    if (!me) {
      body.replaceChildren(previewNote() ?? '', h('div.empty', h('p', 'Sign in to start a thread.'), h('button.btn.small', { type: 'button', on: { click: () => signInDialog(render) } }, 'Sign in')));
      return;
    }
    if (!canPostIn(me, c)) {
      body.replaceChildren(h('div.empty', h('p', 'Only the Hard Graft team can start threads on this board.'), h('a.btn.small', { href: `/community/c/${id}` }, `Back to ${c.name}`)));
      return;
    }
    const title = h('input', { id: 'nt-title', name: 'title', required: true, minlength: '6', maxlength: '120' }) as HTMLInputElement;
    const text = h('textarea', { id: 'nt-body', name: 'body', required: true, minlength: '10', maxlength: '10000' }) as HTMLTextAreaElement;
    const err = h('p.err', { role: 'alert' });
    const boardSel = h('select', { id: 'nt-board', name: 'board' }, CATEGORIES.filter((x) => canPostIn(me, x)).map((x) => h('option', { value: x.id, selected: x.id === id }, `${x.group}: ${x.name}`))) as HTMLSelectElement;
    body.replaceChildren(previewNote() ?? '', h('form', { style: { marginTop: '28px' }, on: { submit: (e: Event) => {
      e.preventDefault();
      if (title.value.trim().length < 6) return void (err.textContent = 'Give the thread a title of at least 6 characters.');
      if (text.value.trim().length < 10) return void (err.textContent = 'Write at least a sentence.');
      guard(() => {
        const t = community.createThread(boardSel.value, title.value, text.value);
        toast('Thread posted');
        go(`/community/t/${t.id}`, true);
      });
    } } },
      h('div.field', h('label', { for: 'nt-board' }, 'Board'), boardSel),
      h('div.field', h('label', { for: 'nt-title' }, 'Title'), title, h('span.hint', 'Say what it\u2019s about. No spoilers in titles.')),
      h('div.field', h('label', { for: 'nt-body' }, 'Post'), text, id === 'bugs' ? h('span.hint', 'Say what happened, what you expected, and your device and browser.') : null),
      err,
      h('div.controls-row', h('button.btn.red', { type: 'submit' }, 'Post thread'), h('a.textbtn', { href: `/community/c/${id}` }, 'Cancel'))));
  };
  render();
  const off = community.changed.on(render);
  return { el: h('div', pageHead('New thread', '', 2, [['Community', '/community'], [c.name, `/community/c/${c.id}`]]), body), meta: { title: `New thread | ${c.name}`, description: c.about }, dispose: off };
}

function guard(fn: () => void): void {
  try {
    fn();
  } catch (e) {
    toast((e as Error).message);
  }
}

function missing(text: string): Page {
  return {
    el: h('div', pageHead('Not here', text, 2, [['Community', '/community']]), h('section.sec', h('div.wrap', h('a.btn', { href: '/community' }, 'Back to the Community')))),
    meta: { title: 'Not found | Community', description: text },
  };
}

// -------------------------------------------------------------------------------------------- join
/** Join: the site's primary action. Pick a name, then say hello in Introductions. */
export function joinPage(): Page {
  const body = h('div.wrap', { style: { paddingBottom: 'var(--sec)', maxWidth: 'calc(980px + 2 * var(--gut))' } });
  const render = () => {
    const me = community.me();
    if (me) {
      body.replaceChildren(
        h('div.who', { style: { margin: '40px 0 28px' } }, avatar(me, true), h('span', 'You\u2019re in as ', h('b', me.name), community.live ? '.' : ' (preview).')),
        h('div.controls-row', h('a.btn.red', { href: '/community/c/introductions/new' }, 'Say hello'), h('a.btn', { href: '/community' }, 'Go to the forum')),
        previewNote() ?? '',
      );
      return;
    }
    const input = h('input', { id: 'join-name', name: 'name', required: true, minlength: '3', maxlength: '20', autocomplete: 'username', placeholder: 'e.g. TannerRoadTerry' }) as HTMLInputElement;
    const err = h('p.err', { id: 'join-err', role: 'alert' });
    const form = h('form', { style: { maxWidth: '520px' }, on: { submit: (e: Event) => {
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
      h('button.btn.red', { type: 'submit' }, 'Join the community'));
    body.replaceChildren(
      h('ul.plays', { style: { margin: '40px 0 48px' } },
        h('li', h('h3', 'Talk to players'), h('p', 'Tactics, builds, side streets and stashes. Ask, answer, argue.')),
        h('li', h('h3', 'Shape the game'), h('p', 'Suggestions, feature requests and bug reports go straight to the team.')),
        h('li', h('h3', 'Hear it first'), h('p', 'Announcements, development updates and new music land here.'))),
      form,
      previewNote() ?? '',
    );
  };
  render();
  const off = community.changed.on(render);
  return {
    el: h('div', pageHead('Join the community', 'Players, listeners and the team, in one place.', 2), body),
    meta: { title: 'Join the community', description: 'Join the Hard Graft community: talk to players, shape the game and hear it first.' },
    dispose: off,
  };
}
