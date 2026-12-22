/**
 * Suggestions under a news article: account holders post what they'd like to see, and the latest ideas show
 * underneath. Each suggestion is a thread on the Community's Suggestions & Ideas board, so it's posted, rate-limited,
 * moderated and replied to like any other post (the database's forum_create_thread decides who may post).
 */
import { community } from '../community/store.js';
import { h, icon, timeAgo, toast } from '../lib/dom.js';
import { signInDialog } from './community.js';

const BOARD = 'suggestions';
/** Suggestions shown under the box. */
const SHOWN = 6;

export function suggestBox(heading: string, intro: string): { el: HTMLElement; dispose: () => void } {
  const root = h('section.suggest', { id: 'suggest', 'aria-labelledby': 'suggest-h' });
  let busy = false;
  // Keeps what someone's typing when the forum redraws round them.
  let draft = { title: '', body: '' };

  const list = () => {
    const ideas = community.threads(BOARD, 'new').filter((t) => !t.removed).slice(0, SHOWN);
    if (!ideas.length) return h('p.muted.suggest-empty', 'No suggestions yet. Yours could be the first.');
    return h('ul.suggest-list', ideas.map((t) => {
      const replies = t.posts.filter((p) => !p.deleted && !p.removed).length - 1;
      return h('li', h('a', { href: `/community/t/${t.id}` },
        h('b', t.title),
        h('span.muted', `${t.author.name} \u00b7 ${timeAgo(t.created)}${replies > 0 ? ` \u00b7 ${replies} ${replies === 1 ? 'reply' : 'replies'}` : ''}`)));
    }));
  };

  const form = () => {
    const me = community.me();
    if (!me) {
      return h('div.suggest-signin',
        h('p', community.live ? 'Log in to add your suggestion. Accounts are free.' : 'Sign in to add your suggestion.'),
        h('div.suggest-acts',
          h('button.btn.red', { type: 'button', on: { click: () => signInDialog(render) } }, community.live ? 'Log in' : 'Sign in'),
          community.live ? h('a.btn', { href: '/signup' }, 'Sign up free') : null));
    }
    if (me.blocked) return h('p.muted.suggest-signin', icon('lock', 16), ' ', me.blocked);
    const title = h('input', { id: 'sg-title', name: 'title', maxlength: '120', autocomplete: 'off', placeholder: 'For example: let us go inside every house' }) as HTMLInputElement;
    const body = h('textarea', { id: 'sg-body', name: 'body', rows: '4', maxlength: '4000', placeholder: 'Tell us more, if you like: how it would work, what it would add.' }) as HTMLTextAreaElement;
    title.value = draft.title;
    body.value = draft.body;
    title.addEventListener('input', () => (draft.title = title.value));
    body.addEventListener('input', () => (draft.body = body.value));
    const err = h('p.err', { role: 'alert' });
    return h('form.suggest-form', { on: { submit: async (e: Event) => {
      e.preventDefault();
      if (busy) return;
      const t = title.value.trim();
      if (t.length < 6) return void (err.textContent = 'Sum up your idea in at least 6 characters.', title.focus());
      busy = true;
      err.textContent = '';
      try {
        await community.createThread(BOARD, t, body.value.trim() || t);
        draft = { title: '', body: '' };
        toast('Thanks, your suggestion is posted');
        render();
      } catch (x) {
        err.textContent = x instanceof Error ? x.message : 'Something went wrong. Try again.';
      } finally {
        busy = false;
      }
    } } },
      h('div.field', h('label', { for: 'sg-title' }, 'Your idea in a few words'), title),
      h('div.field', h('label', { for: 'sg-body' }, 'More detail (optional)'), body),
      err,
      h('div.suggest-acts', h('button.btn.red', { type: 'submit' }, 'Post suggestion'), h('span.muted', `Posting as ${me.name}`)));
  };

  const render = () => {
    root.replaceChildren(
      h('h2.h-sub#suggest-h', heading),
      h('p.suggest-intro', intro),
      form(),
      h('div.suggest-latest',
        h('h3', 'Latest suggestions'),
        list(),
        h('a.textbtn', { href: `/community/c/${BOARD}` }, 'See every suggestion')));
  };
  render();
  // Redraw as suggestions load or someone logs in, but never over a half-written one.
  const off = community.changed.on(() => {
    if (root.contains(document.activeElement) && document.activeElement?.closest('.suggest-form')) return;
    render();
  });
  return { el: root, dispose: off };
}
