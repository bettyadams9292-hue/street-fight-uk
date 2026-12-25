/** Pieces several pages use: PLAY NOW, Sign up, page headers, the trailer, screenshots, and in-page dialogs. */
import { LAUNCHED, PLAY_URL } from '../config.js';
import { clockLine, EA_NEWS } from './countdown.js';
import { SCREENSHOTS, TRAILER, type Feature } from '../data/content.js';
import { currentUser } from '../lib/auth.js';
import { h, icon, toast } from '../lib/dom.js';
import { playHref, wasMember } from '../lib/join.js';
import { hasPlayed } from '../lib/played.js';
import { streetImg } from '../lib/img.js';
import { painting, rain } from '../lib/painting.js';

/**
 * To the original, the browser game: plain unless it's asked for in red, because the full game's button is the red one
 * (pages/versions.ts). By way of Sign up or Log in for anyone who isn't logged in (lib/join.ts playHref). With
 * LAUNCHED off (config.ts) it's a button that says COMING SOON and does nothing but say so.
 */
export function playButton(cls = ''): HTMLElement {
  if (LAUNCHED && PLAY_URL) return h(`a.btn${cls}.play-btn`, { href: playHref() }, h('span.pn', 'Play the original free'));
  return h('button.btn.play-btn.soon', {
    type: 'button', 'aria-disabled': 'true', 'aria-label': 'Play the original: coming soon',
    on: { click: () => toast('Not yet. You’ll see it on the News page first.') },
  }, h('span.pn', 'Play the original'), h('span.cs', 'Coming soon'));
}

/** The site's primary action: Sign up for a free account, or, once you're logged in, your account. */
export function joinButton(cls = '.red', label = 'Sign up'): HTMLElement {
  const me = currentUser();
  return me ? h(`a.btn${cls}`, { href: '/account' }, 'Your account') : h(`a.btn${cls}`, { href: '/signup' }, label);
}

export function pageHead(title: string, lede: string, street: number, crumbs?: [string, string][]): HTMLElement {
  return h('header.page-head',
    h('div.bg', { 'aria-hidden': 'true' }, painting(street, { eager: true })),
    rain(),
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

/**
 * The ledger (website/DESIGN.md): what a list belongs to on the left, its ruled entries on the right. How it plays, the
 * wiki, the phone's apps and the small print are all set this way.
 */
export function ledger(side: (Node | null)[], entries: Node, cls = ''): HTMLElement {
  return h(`div.ledger${cls}`, h('div.lg-side', side), h('div.lg-main', entries));
}

/** Things to know as ruled entries, each with its icon beside its name. */
export function entryList(list: Feature[]): HTMLElement {
  return h('ul.entries', list.map((f) => h('li.entry',
    h('h3', f.icon ? h('span.en-ic', { 'aria-hidden': 'true' }, icon(f.icon, 22)) : null, f.title),
    h('p', f.body))));
}

/**
 * The strip across the top of every page. One link, the whole strip, so it's an easy tap. Shorter words on a narrow
 * screen. It's about the full game, except for somebody with the original on the go, who gets the way back to theirs
 * ("Back to Brack?" is only for somebody logged in who's been there), and members who've not tried it yet (Leeko, 25
 * Dec 2026).
 */
export function announceBar(): HTMLElement {
  const { long, short, go, href } = stripWords();
  return h('a.announce', { href: href ?? '/news' },
    h('span.announce-long', long), h('span.announce-short', short), h('span.announce-go', go));
}

/** Beside the strip on a screen with the room for it: the clock, leading to the news about early access. */
export const stripClock = (): HTMLElement => h('a.announce-cd', { href: EA_NEWS }, h('span', 'Early access in'), clockLine());

/** The long words, the short ones for a phone, the button, and where it goes. */
function stripWords(): { long: string; short: string; go: string; href: string | null } {
  const played = hasPlayed();
  const href = playHref();
  if (currentUser()) return played
    ? { long: 'Brack’s still there. So are the lads you ran away from.', short: 'Back to Brack?', go: 'Play free', href }
    : { long: 'You’ve got the account. You’ve not set foot on Tanner Road yet.', short: 'Not been to Brack yet?', go: 'Play free', href };
  if (played) return wasMember()
    ? { long: 'Your game’s where you left it. Log in and get back to it.', short: 'Your game’s still here.', go: 'Log in', href }
    : { long: 'Your old game’s still in this browser. Make a free account and carry on.', short: 'Your old game’s still here.', go: 'Sign up', href };
  if (wasMember()) return { long: 'Log in and the original’s yours to play, free.', short: 'Log in and play free.', go: 'Log in', href };
  return { long: 'Hard Graft is coming to PC, PlayStation and Xbox.', short: 'Coming to PC and console.', go: 'More', href: '/game' };
}
