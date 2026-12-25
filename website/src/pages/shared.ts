/** Pieces several pages use: PLAY NOW, Sign up, page headers, the trailer, screenshots, and in-page dialogs. */
import { LAUNCHED, PLAY_URL } from '../config.js';
import { SCREENSHOTS, TRAILER, type Boss, type Feature } from '../data/content.js';
import { currentUser } from '../lib/auth.js';
import { h, icon, toast } from '../lib/dom.js';
import { playHref, signUpHref } from '../lib/join.js';
import { fighterImg, streetBg, streetImg } from '../lib/img.js';

/**
 * PLAY NOW. Until launch it's a button that says COMING SOON and does nothing but say so; it can't reach the
 * work-in-progress game. After launch (config.ts) it's a link to the game,
 * by way of Sign up or Log in for anyone who isn't logged in (lib/join.ts playHref).
 */
export function playButton(compact = false): HTMLElement {
  if (LAUNCHED && PLAY_URL) return h(`a.btn.red.play-btn${compact ? '.compact' : ''}`, { href: playHref() }, h('span.pn', 'Play now'));
  return h(`button.btn.play-btn.soon${compact ? '.compact' : ''}`, {
    type: 'button', 'aria-disabled': 'true', 'aria-label': 'Play now: coming soon',
    on: { click: () => toast('Hard Graft isn\u2019t out yet. Launch news goes on the News page first.') },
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
    h('div.over', h('span.stamp', 'Trailer coming soon'), h('p', 'It\u2019ll be right here, and on the News page, the moment it\u2019s ready.')),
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

/** The bosses as cards: each one's district painted behind them, the boss a silhouette lit red, one line about them. */
export function bossGrid(list: Boss[]): HTMLElement {
  return h('div.boss-wrap', h('ul.boss-cards', list.map((b, i) => h('li.boss-card',
    h('div.bc-art', { 'aria-hidden': 'true' }, streetImg(b.art, '', '(max-width: 760px) 80vw, 25vw')),
    fighterImg((i % 5) + 1, '(max-width: 760px) 50vw, 14vw', { class: 'bc-fig', 'aria-hidden': 'true' }),
    h('div.bc-text',
      h('p.bc-where', icon('mapPin', 16), b.where),
      h('h3', b.name),
      h('p.bc-line', b.line))))),
    h('p.rail-hint', { 'aria-hidden': 'true' }, icon('back', 16), `Swipe to meet all ${list.length}`));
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
 * 2026). One link, the whole strip, so it's an easy tap. Shorter words on a narrow screen.
 */
export function announceBar(): HTMLElement {
  return h('a.announce', { href: playHref() ?? '/news/hard-graft-is-going-3d' },
    h('span.announce-long', currentUser() ? 'The 2D game is free on your account. Play it before the 3D and online version.' : 'Make a free account and try Hard Graft in 2D before you buy the 3D and online version.'),
    h('span.announce-short', currentUser() ? 'Try 2D free before 3D and online.' : 'Free account, free 2D game.'),
    h('span.announce-go', currentUser() ? 'Play free' : 'Sign up'));
}

/**
 * What's on the site now (the 2D game, free) and what's coming (the 3D game, then online). On the homepage and The
 * Game page, so nobody mistakes the side-scroller for the finished thing.
 */
export function nowAndNext(): HTMLElement {
  return h('section.sec.now-next', { 'aria-labelledby': 'nn-title' }, h('div.wrap',
    h('h2.h-sec', { id: 'nn-title' }, 'Play it in 2D today'),
    h('div.nn-grid',
      h('div.nn-card.now',
        h('span.stamp', 'Free to play'),
        h('h3', 'The game on this site'),
        h('p', 'This is Hard Graft as it started out: a side-scroller, played left and right along the main road. It\u2019s free with a Hard Graft account, the account is free too, and it\u2019s all in there: the twenty districts, the bosses, the jobs, the Metro, the CaliPhone and the music.'),
        h('div.nn-acts', currentUser() ? playButton() : h('a.btn.red', { href: signUpHref(PLAY_URL) }, 'Sign up and play free'))),
      h('div.nn-card.next',
        h('span.stamp', 'In the works'),
        h('h3', 'Next, Hard Graft in 3D'),
        h('p', 'We\u2019ve started building Hard Graft as a full 3D town, with the camera behind your fighter and the whole street around you. It\u2019s an early prototype for now, but the finished game will be fully ultra-realistic, with gorgeous graphics and smooth, lag-free play. Everything you love in the side-scroller comes with it, and online play arrives alongside. We haven\u2019t set a date yet.'),
        h('div.nn-acts', h('a.btn', { href: '/news/a-walk-round-the-3d-town' }, 'Look round the 3D town'), h('a.btn', { href: '/news/a-walk-round-the-3d-town#suggest' }, 'Suggest something'))),
    )));
}
