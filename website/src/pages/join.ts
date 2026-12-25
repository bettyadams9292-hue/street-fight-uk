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
  home: { title: 'You’ve read this far', line: 'You may as well come in. An account’s free, and it’s the one you’ll be walking into Brack with. You can play the original on it tonight.', play: true },
  game: { title: 'Get your name down', line: 'A free account keeps everything in one place, and it gets you a say in what we build. The original’s free to play on it while you wait.', play: true },
  town: { title: 'Go and see it', line: 'It looks quiet from up here. Make a free account and find out what it’s like at street level.', play: true },
  phone: { title: 'Get your own CaliPhone', line: 'There’s one in your pocket the minute you start. The account’s free, and so’s the original.', play: true },
  original: { title: 'It costs nothing', line: 'Make a free account and you’re on Tanner Road in a minute. It’s the same account you’ll use for the full game.', play: true },
  wiki: { title: 'That’s the theory', line: 'Mo’s got a different way of teaching it. Make a free account and go and see him.', play: true },
  cartoons: { title: 'Tell us what you thought', line: 'Did the pigeon do it? Get a free account and argue it out on the forum. You can play the original on it as well.' },
  community: { title: 'Say something', line: 'You can read all of it for nothing. You can answer back for nothing as well, once you’ve got an account.' },
  news: { title: 'Have your say', line: 'We read what gets posted. Make a free account, tell us what you’d change, and play the original while we’re changing it.' },
  store: { title: 'Not sure yet?', line: 'Play the original first. It’s the same town and the same people, it’s free, and it’s all on the one account.', play: true },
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
  ['edit', 'Your oar in on what we build next'],
];

/** The pop-up's messages. The first is for a first visit; after that the rest take turns, in order. Two short lines at most: it has to fit a phone held sideways. */
export const INVITES: { title: string; line: string; fighter: number; street: number }[] = [
  { title: 'First time in Brack?', line: 'You\u2019ll want a name. People round here like to know who they\u2019re talking to. It\u2019s free, and so\u2019s the original.', fighter: 2, street: 1 },
  { title: 'Hey, you!', line: 'Why aren\u2019t you a member yet? It\u2019s free, it takes a minute, and there\u2019s a whole game behind it.', fighter: 1, street: 2 },
  { title: 'Mo\u2019s asking', line: 'He wants to know if you\u2019re coming or not. He\u2019s not good at waiting. The account\u2019s free and so\u2019s the original.', fighter: 3, street: 3 },
  { title: 'Still just looking?', line: 'The lads by the garages have noticed. Get yourself a name before they give you one.', fighter: 4, street: 1 },
  { title: 'What do we call you?', line: 'At the moment it\u2019s \u201cthat one by the door\u201d. Pick something better. It won\u2019t cost you anything.', fighter: 5, street: 4 },
  { title: 'You again?', line: 'Back for another look, and still no account. Go on. It\u2019s free, and you can play tonight.', fighter: 1, street: 3 },
  { title: 'The kettle\u2019s on', line: 'It\u2019s Monday morning on Tanner Road and there\u2019s a cup out for you. All we need is a name.', fighter: 2, street: 1 },
  { title: 'Got a minute?', line: 'That\u2019s all it takes. Pick a name, and you can be on Tanner Road tonight for nothing.', fighter: 3, street: 2 },
  { title: 'What\u2019s stopping you?', line: 'It\u2019s not the money, because it\u2019s free. It\u2019s not the download, because there isn\u2019t one.', fighter: 4, street: 4 },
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
