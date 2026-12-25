/**
 * One game, two ways in (Leeko's positioning brief, 25 Dec 2026; website/PRODUCT.md, One game). The full experience is
 * Hard Graft in 3D, on PC and console: it leads everywhere. The original experience is the side-scroller it began as,
 * free in the browser: always easy to find, never beside the full game as if it were another product.
 */
import { EARLY_ACCESS, RELEASE } from '../config.js';
import { TRAILER } from '../data/content.js';
import { GAME_LICENCE, gbp } from '../data/store.js';
import { h } from '../lib/dom.js';
import type { Page } from '../lib/router.js';
import { clockPanel, PLATFORM_WORDS } from './countdown.js';
import { pageHead, playButton, trailerBlock } from './shared.js';

const TOWN_POST = '/news/a-walk-round-the-3d-town';

/** The way to buy it, the same words everywhere. */
export const buyLink = (cls = '.red'): HTMLElement =>
  h(`a.btn${cls}`, { href: '/store' }, `Get in early${GAME_LICENCE.pricePence == null ? '' : ` for ${gbp(GAME_LICENCE.pricePence)}`}`);

const SHOTS: [string, string, number, number][] = [
  ['/img/news/going-3d-estate-pavement.webp', 'Out on the estate', 1600, 768],
  ['/img/news/3d-town/streets-06.webp', 'The flats after dark', 956, 501],
  ['/img/news/3d-town/shops-05.webp', 'The shopping street', 845, 435],
  ['/img/news/3d-town/pub-01.webp', 'The bar at Weatherspoons', 673, 380],
  ['/img/news/3d-town/rooms-08.webp', 'The ring', 888, 501],
];

/** The full experience: the homepage's first big section, and The Game's. */
export function fullGame(): HTMLElement {
  return h('section.sec.full-game', { id: 'full', 'aria-labelledby': 'full-title' }, h('div.wrap',
    h('div.sec-head', h('div',
      h('span.stamp', 'In development'),
      h('h2.h-sec', { id: 'full-title' }, 'Every street has a story'),
      h('p.lede', 'Brack, rebuilt from the ground up in full 3D. Walk its streets, open its doors and meet the people who run it.')),
      h('a.btn', { href: TOWN_POST }, 'See more of Brack')),
    h('ul.full-shots', SHOTS.map(([src, caption, width, height]) => h('li', h('img', { src, alt: caption, width, height, loading: 'lazy', decoding: 'async' }), h('span', caption)))),
    h('p.full-note', 'Early prototype with placeholder assets. Not representative of the final game.'),
    h('div.full-buy',
      h('p', `Early access begins ${EARLY_ACCESS.short}. The game will still be in development, and the full release is included when it arrives in ${RELEASE}.`),
      buyLink())));
}

/** The original experience, in its place: further down, smaller, and one press away. */
export function originalSection(): HTMLElement {
  return h('section.sec.orig', { 'aria-labelledby': 'orig-title' }, h('div.wrap', h('div.orig-card',
    h('a.orig-pic', { href: '/original', tabindex: '-1', 'aria-hidden': 'true' }, h('img', { src: TRAILER.still ?? '', alt: '', loading: 'lazy', decoding: 'async', width: 1280, height: 720 })),
    h('div',
      h('p.orig-kicker', 'The original experience'),
      h('h2.h-sub', { id: 'orig-title' }, 'Where it started'),
      h('p', 'Hard Graft began in the browser, on one long road through twenty districts. Every street, every boss and every grudge started here. It’s still open, and it’s still free.'),
      h('p.muted', 'Free account required. Nothing to install.'),
      h('div.controls-row', playButton(), h('a.textbtn', { href: '/original' }, 'The story so far'))))));
}

/** /original: the browser game's own page, with its trailer. */
export function originalPage(): Page {
  const el = h('div',
    pageHead('The Original', 'Where Hard Graft began. Free to play in your browser.', 1),
    h('section.sec', h('div.wrap.split',
      h('div',
        h('h2.h-sec', 'One long road'),
        h('p.lede', { style: { marginTop: '24px' } }, 'From Tanner Road to the gates of Hale House. Twenty districts, and somebody in charge of most of them.')),
      h('div',
        h('p', 'This is the side-scrolling game that built Brack: its streets, its bosses, its jobs and its music. The full 3D game carries the same story into a much bigger town.'),
        h('p.muted', 'Free account required. Nothing to install.'),
        h('div.controls-row', { style: { marginTop: '24px' } }, playButton('.red'), h('a.btn', { href: '/wiki' }, 'How to play'))))),
    h('section.sec', { 'aria-labelledby': 'orig-trailer', style: { paddingTop: 0 } }, h('div.wrap',
      h('h2.h-sub', { id: 'orig-trailer', style: { marginBottom: '24px' } }, 'Trailer'), trailerBlock())),
    h('div.wrap.cd-slot', { style: { paddingBottom: 'var(--sec)' } }, clockPanel({ title: 'The full game', line: `Early access opens on ${EARLY_ACCESS.day}, on ${PLATFORM_WORDS}. Full release ${RELEASE}.` })));
  return { el, meta: { title: 'The Original', description: 'Where Hard Graft started: the original side-scroller, free to play in your browser. The full 3D game is in development for PC, PlayStation and Xbox.', image: TRAILER.still } };
}

