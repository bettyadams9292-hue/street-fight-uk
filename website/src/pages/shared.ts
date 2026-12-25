/** Pieces several pages use: PLAY NOW, Sign up, page headers, the trailer, screenshots, and in-page dialogs. */
import { EARLY_ACCESS, LAUNCHED, PLAY_URL, RELEASE } from '../config.js';
import { clockLine, EA_NEWS, PLATFORM_WORDS } from './countdown.js';
import { SCREENSHOTS, TRAILER, type Feature } from '../data/content.js';
import { currentUser } from '../lib/auth.js';
import { h, icon, toast } from '../lib/dom.js';
import { playHref, signUpHref, wasMember } from '../lib/join.js';
import { hasPlayed } from '../lib/played.js';
import { streetBg, streetImg } from '../lib/img.js';

/**
 * PLAY NOW. Until launch it's a button that says COMING SOON and does nothing but say so; it can't reach the
 * work-in-progress game. After launch (config.ts) it's a link to the game,
 * by way of Sign up or Log in for anyone who isn't logged in (lib/join.ts playHref).
 */
export function playButton(compact = false): HTMLElement {
  if (LAUNCHED && PLAY_URL) return h(`a.btn.red.play-btn${compact ? '.compact' : ''}`, { href: playHref() }, h('span.pn', 'Play now'));
  return h(`button.btn.play-btn.soon${compact ? '.compact' : ''}`, {
    type: 'button', 'aria-disabled': 'true', 'aria-label': 'Play now: coming soon',
    on: { click: () => toast('Not yet. You’ll see it on the News page first.') },
  }, h('span.pn', 'Play now'), h('span.cs', 'Coming soon'));
}

/** The site's primary action: Sign up for a free account, or, once you're logged in, your account. */
export function joinButton(cls = '.red', label = 'Sign up'): HTMLElement {
  const me = currentUser();
  return me ? h(`a.btn${cls}`, { href: '/account' }, 'Your account') : h(`a.btn${cls}`, { href: '/signup' }, label);
}

export function pageHead(title: string, lede: string, street: number, crumbs?: [string, string][]): HTMLElement {
  return h('header.page-head',
    h('div.bg', { style: { backgroundImage: streetBg(street) }, 'aria-hidden': 'true' }),
    h('div.wrap',
      crumbs ? h('nav.crumbs', { 'aria-label': 'Breadcrumb' }, crumbs.flatMap(([label, href], i) => [i ? h('span', { 'aria-hidden': 'true' }, '/') : null, href ? h('a', { href }, label) : h('span', { 'aria-current': 'page' }, label)])) : null,
      h('h1', title),
      lede ? h('p.lede', lede) : null,
    ),
  );
}

/** The trailer: plays when there's a file, otherwise says plainly it isn't out yet. */
export function trailerBlock(): HTMLElement {
  if (TRAILER.src) {
    // Plays once on its own when the page opens. Browsers only start video by itself with the sound off, so it
    // starts muted; the controls are there to turn it up. No loop.
    const v = h('video', { src: TRAILER.src, poster: TRAILER.still, controls: true, autoplay: true, muted: true, playsinline: true, preload: 'auto', 'aria-label': 'Hard Graft trailer', style: { width: '100%', height: '100%' } }) as HTMLVideoElement;
    v.muted = true;
    v.loop = false;
    void v.play().catch(() => {});
    return h('div.trailer', v);
  }
  return h('div.trailer',
    streetImg(TRAILER.poster, '', '(max-width: 1100px) 100vw, 1100px'),
    h('div.over', h('span.stamp', 'Trailer coming soon'), h('p', 'It’ll be here the minute it’s ready.')),
  );
}

export function openTrailer(): void {
  const opener = document.activeElement as HTMLElement | null;
  const close = () => {
    modal.remove();
    removeEventListener('keydown', onKey);
    opener?.focus();
  };
  const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
  const closeB = h('button.icon-btn', { type: 'button', 'aria-label': 'Close the trailer', on: { click: close } }, icon('close', 28));
  const modal = h('div.modal', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Trailer', on: { click: (e: MouseEvent) => e.target === modal && close() } },
    h('div.modal-inner', closeB, trailerBlock()));
  document.body.appendChild(modal);
  addEventListener('keydown', onKey);
  closeB.focus();
}

/** Screenshots that exist; null while none have been added (no empty placeholders on a public page). */
export function screenshots(): HTMLElement | null {
  const real = SCREENSHOTS.filter((m) => m.src);
  if (!real.length) return null;
  return h('ul.shots', real.map((m) => h('li.shot', h('img', { src: m.src!, alt: m.alt, loading: 'lazy', decoding: 'async' }))));
}

// ------------------------------------------------------------------------------------------ dialogs
/** Ask for a short piece of text in the site's own dialog. Resolves null when cancelled. */
export function askText(title: string, label: string, value = '', action = 'Save'): Promise<string | null> {
  return new Promise((resolve) => {
    const input = h('input', { id: 'ask-in', value, maxlength: '60', required: true, autocomplete: 'off' }) as HTMLInputElement;
    const err = h('p.err', { role: 'alert' });
    const dlg = h('dialog.dialog', { 'aria-labelledby': 'ask-t' }) as HTMLDialogElement;
    let result: string | null = null;
    const form = h('form', { method: 'dialog' },
      h('h2', { id: 'ask-t' }, title),
      h('div.field', h('label', { for: 'ask-in' }, label), input, err),
      h('div.acts', h('button.btn.small', { type: 'button', on: { click: () => dlg.close() } }, 'Cancel'), h('button.btn.red.small', { type: 'submit' }, action)));
    form.addEventListener('submit', (e) => {
      if (!input.value.trim()) {
        e.preventDefault();
        err.textContent = 'Type a name first.';
        return;
      }
      result = input.value.trim();
    });
    dlg.append(form);
    dlg.addEventListener('close', () => {
      dlg.remove();
      resolve(result);
    });
    document.body.append(dlg);
    dlg.showModal();
    input.select();
  });
}

/** Confirm something that can't be undone, in the site's own dialog. */
export function confirmBox(title: string, text: string, action: string): Promise<boolean> {
  return new Promise((resolve) => {
    const dlg = h('dialog.dialog', { 'aria-labelledby': 'cf-t' }) as HTMLDialogElement;
    let ok = false;
    const go = h('button.btn.red.small', { type: 'submit' }, action);
    const form = h('form', { method: 'dialog' }, h('h2', { id: 'cf-t' }, title), h('p', text),
      h('div.acts', h('button.btn.small', { type: 'button', on: { click: () => dlg.close() } }, 'Keep it'), go));
    form.addEventListener('submit', () => (ok = true));
    dlg.append(form);
    dlg.addEventListener('close', () => {
      dlg.remove();
      resolve(ok);
    });
    document.body.append(dlg);
    dlg.showModal();
  });
}

/** Features as cards, each with its icon in a lit ring. */
export function featureGrid(list: Feature[]): HTMLElement {
  return h('ul.feature-cards', list.map((f) => h('li.feature-card',
    h('span.fc-icon', { 'aria-hidden': 'true' }, icon(f.icon ?? 'check', 26)),
    h('h3', f.title),
    h('p', f.body))));
}

/**
 * The strip across the top of every page while the 2D game is free and the 3D game is being built (Leeko, 22 Dec
 * 2026). One link, the whole strip, so it's an easy tap. Shorter words on a narrow screen. What it says goes by whether
 * they've got an account and whether they've played (Leeko, 25 Dec 2026): "Back to Brack?" is only for somebody who's
 * been there.
 */
export function announceBar(): HTMLElement {
  const [long, short, go] = stripWords();
  return h('a.announce', { href: playHref() ?? '/news/hard-graft-is-going-3d' },
    h('span.announce-long', long), h('span.announce-short', short), h('span.announce-go', go));
}

/** Beside the strip on a screen with the room for it: the clock, leading to the news about early access. */
export const stripClock = (): HTMLElement => h('a.announce-cd', { href: EA_NEWS }, h('span', 'Early access in'), clockLine());

/** The long words, the short ones for a phone, and the button. */
function stripWords(): [string, string, string] {
  const played = hasPlayed();
  if (currentUser()) return played
    ? ['Brack’s still there. So are the lads you ran away from.', 'Back to Brack?', 'Play free']
    : ['You’ve got the account. You’ve not set foot on Tanner Road yet.', 'Not been to Brack yet?', 'Play free'];
  // Logged out, but this browser's had an account: Log in, not Sign up.
  if (wasMember()) return played
    ? ['Your game’s where you left it. Log in and get back to it.', 'Your game’s still here.', 'Log in']
    : ['Log in and the 2D game’s yours to play, free.', 'Log in and play free.', 'Log in'];
  return played
    ? ['Your old game’s still in this browser. Make a free account and carry on.', 'Your old game’s still here.', 'Sign up']
    : ['Hard Graft in 2D is free with an account. Come and see if you can handle Tanner Road.', 'Free account, free 2D game.', 'Sign up'];
}

/**
 * What's on the site now (the 2D game, free) and what's coming (early access, then the full release). On the homepage
 * and The Game page, so nobody mistakes the side-scroller for the finished thing.
 */
export function nowAndNext(): HTMLElement {
  return h('section.sec.now-next', { 'aria-labelledby': 'nn-title' }, h('div.wrap',
    h('h2.h-sec', { id: 'nn-title' }, 'Start here'),
    h('ol.nn-grid',
      h('li.nn-card.now',
        h('span.nn-when', 'Tonight'),
        h('h3', 'Brack from the side'),
        h('p', 'The original 2D game, left to right down the main road with trouble at both ends. Twenty districts, everybody who runs them, the jobs, the Metro and the music. It’s free, and so’s the account.'),
        h('div.nn-acts', currentUser() ? playButton() : h('a.btn.red', { href: signUpHref(PLAY_URL) }, 'Sign up and play free'))),
      h('li.nn-card',
        h('span.nn-when', EARLY_ACCESS.short),
        h('h3', 'Brack from the inside'),
        h('p', `Early access to the full 3D game, on ${PLATFORM_WORDS}. It won’t be finished, and you’ll be walking round it while we’re still putting bits up. Buy it here and you’re in from the first day.`),
        h('div.nn-acts', h('a.btn', { href: '/store' }, 'Get in early'), h('a.btn', { href: '/news/a-walk-round-the-3d-town' }, 'Look round it'))),
      h('li.nn-card',
        h('span.nn-when', RELEASE),
        h('h3', 'The whole thing'),
        h('p', 'The full release. Fully ultra-realistic, and it’ll run without a stutter. The pictures you’ve seen so far are an early prototype, and it’ll look a world away from them. If you were in early, there’s nothing more to pay.'),
        h('div.nn-acts', h('a.btn', { href: '/news/a-walk-round-the-3d-town#suggest' }, 'Suggest something'))),
    )));
}
