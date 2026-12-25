/**
 * Asking visitors to make an account: the pop-up a first-time visitor gets once they've had a look round, and the
 * red band at the foot of every page. Neither shows to anyone who's logged in. The rules on how often are in
 * lib/join.ts.
 */
import { PLAY_URL } from '../config.js';
import { authChanged, currentUser, rpc } from '../lib/auth.js';
import { h, icon } from '../lib/dom.js';
import { fighterImg, logoImg, streetImg } from '../lib/img.js';
import { logInHref, markAsked, mayAsk, pickName, signUpHref } from '../lib/join.js';
import { go, onNavigate } from '../lib/router.js';
import { nameProblem, USERNAME_MSG } from '../lib/username.js';

// --------------------------------------------------------------------------------------------- the band
interface Pitch { title: string; line: string; play?: boolean }

/** What an account gets you, said for the page you're on (by its section in the menu). */
const PITCH: Record<string, Pitch> = {
  home: { title: 'Get yourself an account', line: 'It\u2019s free. It lets you play the whole 2D game in your browser, post on the forum and have your say on the 3D one.', play: true },
  game: { title: 'Come and play it', line: 'The 2D game is free with an account, and the account\u2019s free too. It runs in your browser, on your phone or your computer.', play: true },
  town: { title: 'Go and see it', line: 'All twenty districts are in the 2D game, and it\u2019s free. Make an account and you can start walking.', play: true },
  phone: { title: 'Get your own CaliPhone', line: 'Every fighter carries one. Make a free account, start the 2D game and it\u2019s in your pocket.', play: true },
  wiki: { title: 'Now try it yourself', line: 'You\u2019ve read how it\u2019s done. The 2D game is free with an account, and Mo will go over the basics with you.', play: true },
  cartoons: { title: 'Tell us what you thought', line: 'Make a free account to talk about the episodes on the forum. It gets you into the 2D game as well.' },
  community: { title: 'Say something', line: 'Anyone can read the forum. To post, reply and react you need an account, and it\u2019s free.' },
  news: { title: 'Have your say', line: 'Make a free account to send us suggestions, reply on the forum and play the 2D game while we build the next one.' },
  store: { title: 'Try it before you buy', line: 'Make a free account and play the 2D game first. Anything you buy later goes on the same account.', play: true },
};

export function joinBand(section: string): HTMLElement {
  const p = PITCH[section] ?? PITCH.home;
  const next = p.play ? PLAY_URL : null;
  return h('section.join-band', { 'aria-labelledby': 'join-title' }, h('div.wrap',
    h('div', h('h2', { id: 'join-title' }, p.title), h('p.lede', p.line)),
    h('div.join-acts',
      h('a.btn.light', { href: signUpHref(next) }, 'Sign up free'),
      h('a.btn', { href: logInHref(next) }, 'Log in')),
    fighterImg(4, '30vw', { class: 'join-fig', 'aria-hidden': 'true' })));
}

/** Pages that are already about accounts, the control centre, and Spliffify (an app, with no foot to its page). */
const NO_BAND = new Set(['account', 'admin', 'music', '']);

/** The band above the footer, kept in step with the page and with who's logged in. The homepage places its own. */
export function siteBand(): HTMLElement {
  const host = h('div');
  let at = '';
  const paint = () => host.replaceChildren(...(currentUser() || NO_BAND.has(at) || at === 'home' ? [] : [joinBand(at)]));
  onNavigate((path, section) => {
    at = path.startsWith('/store/thanks') ? '' : section;
    paint();
  });
  authChanged.on(paint);
  return host;
}

// -------------------------------------------------------------------------------------------- the pop-up
/** On screen this long, or this far down the page, and they've had a look: ask. Never in the first moments. */
const LOOKED_MS = 8000;
const LOOKED_MIN_MS = 2500;
const LOOKED_SCREENS = 0.9;

/** Something else has their attention: a dialog, the trailer, the menu, the full player, a form, a film. */
function engaged(): boolean {
  if (document.hidden || document.querySelector('dialog[open], .modal')) return true;
  if (document.body.matches('.menu-open, .fp-open')) return true;
  if (document.fullscreenElement) return true;
  return !!document.activeElement?.matches('input, textarea, select, iframe, [contenteditable]');
}

export function inviteFirstTimers(): void {
  if (!mayAsk()) return;
  let seen = 0;
  let quiet = true;
  onNavigate((_, section) => (quiet = section === 'account' || section === 'admin'));
  const timer = setInterval(() => {
    if (!document.hidden) seen += 500;
    if (seen < LOOKED_MIN_MS || (seen < LOOKED_MS && scrollY < innerHeight * LOOKED_SCREENS)) return;
    if (quiet || engaged()) return;
    clearInterval(timer);
    // Another tab may have asked, or logged in, since.
    if (mayAsk()) openInvite();
  }, 500);
}

const GETS: [string, string][] = [
  ['fist', 'Play the whole 2D game in your browser'],
  ['chat', 'Post and reply on the forum'],
  ['edit', 'Tell us what you want in the 3D game'],
];

export function openInvite(): void {
  markAsked();
  const err = h('p.err', { id: 'jn-err', role: 'alert' });
  const input = h('input', { id: 'jn-name', name: 'username', maxlength: '20', autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', 'aria-describedby': 'jn-err' }) as HTMLInputElement;
  const submit = h('button.btn.red.wide', { type: 'submit' }, 'Sign up free') as HTMLButtonElement;
  const dlg = h('dialog.dialog.invite', { 'aria-labelledby': 'jn-title' }) as HTMLDialogElement;
  const say = (text: string) => {
    err.textContent = text;
    if (text) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  };
  const leave = (path: string) => {
    dlg.close();
    go(path);
  };
  input.addEventListener('input', () => say(''));

  const form = h('form', { novalidate: true, on: { submit: async (e: Event) => {
    e.preventDefault();
    const name = input.value.trim();
    // No name yet is fine: they can pick one on the next page.
    if (name) {
      const bad = /^[A-Za-z0-9_]{3,20}$/.test(name) ? '' : USERNAME_MSG.username_invalid;
      if (bad) return (say(bad), input.focus());
      submit.disabled = true;
      const taken = await nameProblem(name, rpc);
      submit.disabled = false;
      if (!dlg.open) return;
      if (taken) return (say(taken), input.focus());
      pickName(name);
    }
    leave(signUpHref(PLAY_URL));
  } } },
    h('h2', { id: 'jn-title', tabindex: '-1', autofocus: true }, 'First time in Brack?'),
    h('p.invite-lede', 'Make a Hard Graft account. It\u2019s free, and it lets you:'),
    h('ul.invite-gets', GETS.map(([ic, text]) => h('li', icon(ic, 20), text))),
    h('div.field', h('label', { for: 'jn-name' }, 'Pick a username'), input, err),
    submit,
    h('div.invite-foot',
      h('a.textbtn', { href: logInHref(PLAY_URL), on: { click: (e: Event) => { e.preventDefault(); leave(logInHref(PLAY_URL)); } } }, 'I\u2019ve got an account'),
      h('button.textbtn', { type: 'button', on: { click: () => dlg.close() } }, 'Not now')));

  dlg.append(
    h('div.invite-art', { 'aria-hidden': 'true' },
      streetImg(1, '', '(max-width: 760px) 100vw, 420px', { loading: 'eager' }),
      fighterImg(2, '260px', { class: 'invite-fig', loading: 'eager' }),
      logoImg('200px', { alt: '', class: 'invite-logo' })),
    form,
    h('button.icon-btn.invite-x', { type: 'button', 'aria-label': 'Close', on: { click: () => dlg.close() } }, icon('close', 24)));
  // A press on the dark round the outside closes it too.
  dlg.addEventListener('click', (e) => e.target === dlg && dlg.close());
  // Logged in from another tab, or gone somewhere with the browser's back button.
  const off = authChanged.on((u) => u && dlg.close());
  const back = () => dlg.close();
  addEventListener('popstate', back);
  dlg.addEventListener('close', () => {
    off();
    removeEventListener('popstate', back);
    dlg.remove();
  });
  document.body.append(dlg);
  dlg.showModal();
}
