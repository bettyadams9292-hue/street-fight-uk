/**
 * One game, two ways in (Leeko's positioning brief, 25 Dec 2026; website/PRODUCT.md, One game). The full experience is
 * Hard Graft in 3D, on PC and console: it leads everywhere. The original experience is the side-scroller it began as,
 * free in the browser: always easy to find, never beside the full game as if it were another product.
 */
import { EARLY_ACCESS, RELEASE } from '../config.js';
import { TRAILER } from '../data/content.js';
import { GAME_LICENCE, gbp } from '../data/store.js';
import { h } from '../lib/dom.js';
import { moving } from '../lib/motion.js';
import type { Page } from '../lib/router.js';
import { clockPanel, PLATFORM_WORDS } from './countdown.js';
import { reel, type Shot } from './reel.js';
import { pageHead, playButton, trailerBlock } from './shared.js';

const TOWN_POST = '/news/a-walk-round-the-3d-town';

/** The way to buy it, the same words everywhere. */
export const buyLink = (cls = '.red'): HTMLElement =>
  h(`a.btn${cls}`, { href: '/store' }, `Get in early${GAME_LICENCE.pricePence == null ? '' : ` for ${gbp(GAME_LICENCE.pricePence)}`}`);

const T = '/img/news/3d-town/';
const SHOTS: Shot[] = [
  { src: '/img/news/going-3d-estate-pavement.webp', caption: 'Out on the estate', width: 1600, height: 768, also: ['/img/news/going-3d-hollins-terraces.webp'] },
  { src: `${T}streets-06.webp`, caption: 'The flats after dark', width: 956, height: 501 },
  { src: `${T}shops-05.webp`, caption: 'The shopping street', width: 845, height: 435, also: [`${T}shops-02.webp`, `${T}shops-03.webp`] },
  { src: `${T}pub-01.webp`, caption: 'The bar at Weatherspoons', width: 673, height: 380 },
  { src: `${T}rooms-08.webp`, caption: 'The ring', width: 888, height: 501 },
];

/** The full experience: the homepage's first big section, and The Game's. */
export function fullGame(disposers: (() => void)[]): HTMLElement {
  return h('section.sec.full-game', { id: 'full', 'aria-labelledby': 'full-title' }, h('div.wrap',
    h('div.full-head', h('div',
      h('span.stamp', 'In development'),
      h('h2.h-sec', { id: 'full-title' }, 'Get in amongst it'),
      h('p.lede', 'This is Brack in 3D. You’re on the pavement with the flats above you, and when you push the door at Weatherspoons you’re stood at the bar.')),
      h('a.btn', { href: TOWN_POST }, 'See a hundred pictures')),
    h('div.full-pics', reel(SHOTS, disposers),
      h('p.full-note', 'Early prototype with placeholder assets. Not representative of the final game.')),
    h('div.full-buy',
      h('p', `Early access opens ${EARLY_ACCESS.short}, while we’re still building it. The full release in ${RELEASE} is included.`),
      buyLink())));
}

/**
 * Eight seconds of the browser game being played, cut from its own trailer, over the still in the original's card.
 * Fetched only when it's nearly on screen, plays through once and again if you point at it. Never with reduced
 * motion or data saver.
 */
function scrap(): HTMLElement | null {
  if (!moving() || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return null;
  const v = h('video.scrap', { muted: true, playsinline: true, preload: 'none', tabindex: '-1' }) as HTMLVideoElement;
  v.muted = true;
  const play = () => void v.play().catch(() => {});
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return v.pause();
    if (!v.src) v.src = '/video/original-scrap.mp4';
    if (!v.ended) play();
  }, { threshold: 0.4 });
  io.observe(v);
  v.addEventListener('playing', () => v.classList.add('on'));
  v.addEventListener('ended', () => v.classList.remove('on'));
  v.addEventListener('pointerenter', () => v.ended && play());
  return v;
}

/** The original experience, in its place: further down, smaller, and one press away. */
export function originalSection(): HTMLElement {
  return h('section.sec.orig', { 'aria-labelledby': 'orig-title' }, h('div.wrap', h('div.orig-card',
    h('a.orig-pic', { href: '/original', tabindex: '-1', 'aria-hidden': 'true' }, h('img', { src: TRAILER.still ?? '', alt: '', loading: 'lazy', decoding: 'async', width: 1280, height: 720 }), scrap()),
    h('div',
      h('p.orig-kicker', 'The original experience'),
      h('h2.h-sub', { id: 'orig-title' }, 'See how far you get'),
      h('p', 'This is where Hard Graft began: a side-scroller with one road, twenty districts and a queue of people stood in the way. It runs in your browser, so you can be on Tanner Road tonight.'),
      h('p.muted', 'Free account required. Nothing to install.'),
      h('div.controls-row', playButton(), h('a.textbtn', { href: '/original' }, 'Watch the trailer'))))));
}

/** /original: the browser game's own page, with its trailer. */
export function originalPage(): Page {
  const el = h('div',
    pageHead('The Original', 'The game that started it. Free, in your browser.', 1),
    h('section.sec', h('div.wrap.split',
      h('div',
        h('h2.h-sec', 'Keep walking right'),
        h('p.lede', { style: { marginTop: '24px' } }, 'Tanner Road’s at one end and Hale House is at the other. Thirteen bosses have a problem with you making the trip.')),
      h('div',
        h('p', 'You don’t have to do it in one go. There’s a dartboard in Weatherspoons, a fight club under the boxing gym, side streets with things hidden down them and a radio station that never repeats itself until it’s played the lot. Some people haven’t left the High Street.'),
        h('p.muted', 'Free account required. Nothing to install.'),
        h('div.controls-row', { style: { marginTop: '24px' } }, playButton('.red'), h('a.btn', { href: '/wiki' }, 'How to play'))))),
    h('section.sec', { 'aria-labelledby': 'orig-trailer', style: { paddingTop: 0 } }, h('div.wrap',
      h('h2.h-sub', { id: 'orig-trailer', style: { marginBottom: '24px' } }, 'Trailer'), trailerBlock())),
    h('div.wrap.cd-slot', { style: { paddingBottom: 'var(--sec)' } }, clockPanel({ title: 'The full game', line: `Early access opens on ${EARLY_ACCESS.day}, on ${PLATFORM_WORDS}. Full release ${RELEASE}.` })));
  return { el, meta: { title: 'The Original', description: 'One road, thirteen bosses and a dartboard. The original Hard Graft is free to play in your browser. The full 3D game is in development for PC, PlayStation and Xbox.', image: TRAILER.still } };
}

