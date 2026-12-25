/**
 * Asking visitors to make an account: the pop-up a first-time visitor gets once they've had a look round, and the
 * red band at the foot of every page. Neither shows to anyone who's logged in. The rules on how often are in
 * lib/join.ts.
 */
import { PLAY_URL } from '../config.js';
import { authChanged, currentUser, rpc } from '../lib/auth.js';
import { h, icon } from '../lib/dom.js';
import { fighterImg, logoImg, streetImg } from '../lib/img.js';
import { logInHref, markAsked, mayAsk, timesAsked, pickName, signUpHref } from '../lib/join.js';
import { go, onNavigate } from '../lib/router.js';
import { nameProblem, USERNAME_MSG } from '../lib/username.js';

// --------------------------------------------------------------------------------------------- the band
interface Pitch { title: string; line: string; play?: boolean }

/** What an account gets you, said for the page you're on (by its section in the menu). */
const PITCH: Record<string, Pitch> = {
  home: { title: 'Play tonight', line: 'Make a free account and the original’s yours to play. The name you pick comes with you into the full game.', play: true },
  game: { title: 'Get your name down', line: 'One free account for the original, the forum and the full game.', play: true },
  town: { title: 'It looks quiet from up here', line: 'Make a free account and you can walk down the High Street tonight. Leave your watch at home.', play: true },
  phone: { title: 'Get your own CaliPhone', line: 'It’s in your pocket from the first morning. Make a free account and start the original.', play: true },
  original: { title: 'Go on, then', line: 'A free account gets you in. It’s the same one you’ll use for the full game.', play: true },
  wiki: { title: 'That’s the theory', line: 'Mo’s got a different way of teaching it. Make a free account and go and see him.', play: true },
  cartoons: { title: 'Tell us what you thought', line: 'Did the pigeon do it? Get a free account and argue it out on the forum.' },
  community: { title: 'Say something', line: 'You can read the lot without an account. You’ll need one to argue.' },
  news: { title: 'What would you change?', line: 'We read what gets posted on the forum. Make a free account and tell us.' },
  store: { title: 'Try it first', line: 'The original’s free to play with an account. Anything you buy goes on the same one.', play: true },
};

export function joinBand(section: string): HTMLElement {
  const p = PITCH[section] ?? PITCH.home;
  const next = p.play ? PLAY_URL : null;
  return h('section.join-band', { 'aria-labelledby': 'join-title' }, h('div.wrap',
    h('div', h('h2', { id: 'join-title' }, p.title), h('p.lede', p.line)),
    h('div.join-acts',
      h('a.btn.light', { href: signUpHref(next) }, 'Sign up free'),
      h('a.btn', { href: logInHref(next) }, 'Log in')),
    h('div.join-figw', { 'aria-hidden': 'true' }, fighterImg(4, '30vw', { class: 'join-fig' }))));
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

/** Asks anyone who isn't a member: once they've had a look round, then again every half hour (lib/join.ts ASK_AGAIN). */
export function inviteVisitors(): void {
  let seen = 0;
  let quiet = true;
  onNavigate((_, section) => (quiet = section === 'account' || section === 'admin'));
  setInterval(() => {
    if (!document.hidden) seen += 500;
    if (seen < LOOKED_MIN_MS || (seen < LOOKED_MS && scrollY < innerHeight * LOOKED_SCREENS)) return;
    if (quiet || engaged()) return;
    // Read fresh each time: another tab may have asked, or logged in, since.
    if (mayAsk()) openInvite();
  }, 500);
}

const GETS: [string, string][] = [
  ['fist', 'The original, free in your browser'],
  ['chat', 'A say on the forum'],
  ['edit', 'Your name, kept for the full game'],
];

/** The pop-up's messages. The first is for a first visit; after that the rest take turns, in order. Two short lines at most: it has to fit a phone held sideways. */
export const INVITES: { title: string; line: string; fighter: number; street: number }[] = [
  { title: 'First time in Brack?', line: 'You\u2019ll want a name. People round here like to know who they\u2019re talking to. It\u2019s free, and so\u2019s the original.', fighter: 2, street: 1 },
  { title: 'Hey, you!', line: 'Why aren\u2019t you a member yet? It\u2019s free, and there\u2019s a whole game you could be playing tonight.', fighter: 1, street: 2 },
  { title: 'Mo\u2019s asking', line: 'He\u2019s stood on your doorstep and he wants to know if you\u2019re coming. It\u2019s free to find out what for.', fighter: 3, street: 3 },
  { title: 'Still just looking?', line: 'The lads by the garages have noticed. Get yourself a name before they give you one.', fighter: 4, street: 1 },
  { title: 'What do we call you?', line: 'At the moment it\u2019s \u201cthat one by the door\u201d. Pick something better. It won\u2019t cost you anything.', fighter: 5, street: 4 },
  { title: 'You again?', line: 'That\u2019s twice you\u2019ve walked past. Make a free account and come in this time.', fighter: 1, street: 3 },
  { title: 'The kettle\u2019s on', line: 'Mo\u2019s on his second cup and you\u2019re still stood outside. Come in. All we need is a name.', fighter: 2, street: 1 },
  { title: 'Got a minute?', line: 'Pick a name, check your email and you\u2019re in. The original\u2019s free and there\u2019s nothing to download.', fighter: 3, street: 2 },
  { title: 'Free means free', line: 'There\u2019s nothing to pay, nothing to download and nobody wants your card number. Just a username.', fighter: 4, street: 4 },
];
const inviteFor = (times: number) => INVITES[times === 0 ? 0 : 1 + ((times - 1) % (INVITES.length - 1))];

export function openInvite(): void {
  const msg = inviteFor(timesAsked());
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
    h('h2', { id: 'jn-title', tabindex: '-1', autofocus: true }, msg.title),
    h('p.invite-lede', msg.line),
    h('ul.invite-gets', GETS.map(([ic, text]) => h('li', icon(ic, 20), text))),
    h('div.invite-go', h('div.field', h('label', { for: 'jn-name' }, 'Pick a username'), input), submit),
    err,
    h('div.invite-foot',
      h('a.textbtn', { href: logInHref(PLAY_URL), on: { click: (e: Event) => { e.preventDefault(); leave(logInHref(PLAY_URL)); } } }, 'I\u2019ve got an account'),
      h('button.textbtn', { type: 'button', on: { click: () => dlg.close() } }, 'Not now')));

  dlg.append(
    h('div.invite-art', { 'aria-hidden': 'true' },
      streetImg(msg.street, '', '(max-width: 760px) 100vw, 420px', { loading: 'eager' }),
      fighterImg(msg.fighter, '260px', { class: 'invite-fig', loading: 'eager' }),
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
