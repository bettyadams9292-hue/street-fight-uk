/** Pieces several pages use: the PLAY NOW button, page headers, the trailer slot, media placeholders. */
import { LAUNCHED, PLAY_URL } from '../config.js';
import { SCREENSHOTS, TRAILER, type MediaSlot } from '../data/content.js';
import { h, icon, toast } from '../lib/dom.js';

/**
 * PLAY NOW. Until launch it's a button that says COMING SOON and does nothing but say so; it can't reach the
 * work-in-progress game. After launch (config.ts) it's a plain link to PLAY_URL.
 */
export function playButton(compact = false): HTMLElement {
  if (LAUNCHED && PLAY_URL) {
    return h(`a.btn.red.play-btn${compact ? '.compact' : ''}`, { href: PLAY_URL }, h('span.pn', 'Play now'));
  }
  return h(`button.btn.play-btn.soon${compact ? '.compact' : ''}`, {
    type: 'button',
    'aria-disabled': 'true',
    'aria-label': 'Play now: coming soon',
    on: { click: () => toast('Hard Graft isn\u2019t out yet. Launch news lands on the News page first.') },
  }, h('span.pn', 'Play now'), h('span.cs', 'Coming soon'));
}

export function pageHead(title: string, lede: string, bg: string, crumbs?: [string, string][]): HTMLElement {
  return h('header.page-head',
    h('div.bg', { style: { backgroundImage: `url("${bg}")` }, 'aria-hidden': 'true' }),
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
    return h('div.trailer', h('video', { src: TRAILER.src, poster: TRAILER.poster, controls: true, preload: 'none', playsinline: true, style: { width: '100%', height: '100%' } }));
  }
  return h('div.trailer',
    h('img', { src: TRAILER.poster, alt: '', loading: 'lazy' }),
    h('div.over', h('span.stamp', 'Trailer coming soon'), h('p', 'The first trailer goes up here and on the News page the day it\u2019s ready.')),
  );
}

export function openTrailer(): void {
  const close = () => {
    modal.remove();
    removeEventListener('keydown', onKey);
    opener?.focus();
  };
  const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
  const opener = document.activeElement as HTMLElement | null;
  const closeB = h('button.icon-btn', { type: 'button', 'aria-label': 'Close the trailer', on: { click: close } }, icon('close', 28));
  const modal = h('div.modal', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Trailer', on: { click: (e: MouseEvent) => e.target === modal && close() } },
    h('div.modal-inner', closeB, trailerBlock()));
  document.body.appendChild(modal);
  addEventListener('keydown', onKey);
  closeB.focus();
}

export function mediaSlot(m: MediaSlot): HTMLElement {
  if (m.src) return h('li.shot', h('img', { src: m.src, alt: m.alt, loading: 'lazy' }));
  return h('li.shot.placeholder', { 'aria-label': `${m.label}: screenshot coming soon` }, h('b', m.label), h('span', 'Screenshot coming soon'));
}

export const screenshots = () => h('ul.shots', SCREENSHOTS.map(mediaSlot));

export function img(src: string, alt: string, opts: Record<string, unknown> = {}): HTMLElement {
  return h('img', { src, alt, loading: 'lazy', decoding: 'async', ...opts });
}
