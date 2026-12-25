/**
 * One game, two ways in (Leeko's positioning brief, 25 Dec 2026; website/PRODUCT.md, One game). The full experience is
 * Hard Graft in 3D, on PC and console: it leads everywhere. The original experience is the side-scroller it began as,
 * free in the browser: always easy to find, never beside the full game as if it were another product.
 */
import { EARLY_ACCESS, FULL_PLATFORMS, RELEASE } from '../config.js';
import { TRAILER } from '../data/content.js';
import { GAME_LICENCE, gbp } from '../data/store.js';
import { h, icon } from '../lib/dom.js';
import type { Page } from '../lib/router.js';
import { clockPanel, PLATFORM_WORDS } from './countdown.js';
import { pageHead, playButton, trailerBlock } from './shared.js';

const TOWN_POST = '/news/a-walk-round-the-3d-town';

/** The way to buy it, the same words everywhere. */
export const buyLink = (cls = '.red'): HTMLElement =>
  h(`a.btn${cls}`, { href: '/store' }, `Get in early${GAME_LICENCE.pricePence == null ? '' : ` for ${gbp(GAME_LICENCE.pricePence)}`}`);

/**
 * Where it's coming out, a plate each: what lands there and when. The pictures are our own (a monitor, a laptop, two
 * controllers), not the shops' logos: Valve, Microsoft and Sony each want theirs used with permission, in their own
 * artwork. When we have those files, put them in static/img/platforms and name them in FULL_PLATFORMS (`logo`).
 */
export function platformPlates(): HTMLElement {
  return h('div.plates-wrap',
    h('h3.plates-title', { id: 'plates' }, 'Where it’s coming out'),
    h('ul.plates', { 'aria-labelledby': 'plates' }, FULL_PLATFORMS.map((p) => h('li.plate',
      h('span.plate-icon', { 'aria-hidden': 'true' }, p.logo ? h('img', { src: p.logo, alt: '' }) : icon(p.icon, 44)),
      h('b.plate-name', p.name),
      h('dl',
        h('div', h('dt', 'Early access'), h('dd', p.early ? EARLY_ACCESS.short : 'Not on this one')),
        h('div.full', h('dt', 'Full release'), h('dd', RELEASE)))))));
}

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
      h('p.lede', 'We’re building all of it in 3D. Same town, same people, only now you’re stood in the middle of the road and there’s a way round the back.')),
      h('a.btn', { href: TOWN_POST }, 'Have a look round')),
    h('ul.full-shots', SHOTS.map(([src, caption, width, height]) => h('li', h('img', { src, alt: caption, width, height, loading: 'lazy', decoding: 'async' }), h('span', caption)))),
    h('p.full-note', 'Early prototype, placeholder assets. The finished game will be fully ultra-realistic and it’ll run without a stutter.'),
    platformPlates(),
    h('div.full-buy',
      h('p', `Early access won’t be finished. You’ll be walking round Brack while we’re still putting bits up. Buy it here once and you’re in on ${EARLY_ACCESS.short}, with the full game yours when it’s out.`),
      buyLink())));
}

/** The original experience, in its place: further down, smaller, and one press away. */
export function originalSection(): HTMLElement {
  return h('section.sec.orig', { 'aria-labelledby': 'orig-title' }, h('div.wrap', h('div.orig-card',
    h('a.orig-pic', { href: '/original', tabindex: '-1', 'aria-hidden': 'true' }, h('img', { src: TRAILER.still ?? '', alt: '', loading: 'lazy', decoding: 'async', width: 1280, height: 720 })),
    h('div',
      h('p.orig-kicker', 'The original experience'),
      h('h2.h-sub', { id: 'orig-title' }, 'Where it started'),
      h('p', 'Before any of this, Hard Graft was a side-scroller in a browser. One long road, left to right, with trouble at both ends. It’s where Mo, the Gaffer and the rest of them come from, and we’re not getting rid of it.'),
      h('p.muted', 'It’s free with a free account, and there’s nothing to install.'),
      h('div.controls-row', playButton(), h('a.textbtn', { href: '/original' }, 'More about it'))))));
}

/** /original: the browser game's own page, with its trailer. */
export function originalPage(): Page {
  const el = h('div',
    pageHead('The Original', 'This is where Hard Graft started. It’s still open and it’s still free.', 1),
    h('section.sec', h('div.wrap.split',
      h('div',
        h('h2.h-sec', 'One long road'),
        h('p.lede', { style: { marginTop: '24px' } }, 'It runs from Tanner Road to the gates of Hale House, and you walk it left to right. There are twenty districts on the way, and somebody in charge of most of them.')),
      h('div',
        h('p', 'We made this first. The town, the bosses, the jobs, the Metro and the music all come from here, and so does the fighting. Then we wanted to know what was round the back of the garages, and that’s how we ended up building the whole place in 3D.'),
        h('p.muted', 'It’s the same Hard Graft. You play this one in your browser with a free account, and there’s nothing to install or pay for.'),
        h('div.controls-row', { style: { marginTop: '24px' } }, playButton('.red'), h('a.btn', { href: '/wiki' }, 'How to play'))))),
    h('section.sec', { 'aria-labelledby': 'orig-trailer', style: { paddingTop: 0 } }, h('div.wrap',
      h('h2.h-sub', { id: 'orig-trailer', style: { marginBottom: '24px' } }, 'A minute of it'), trailerBlock())),
    h('div.wrap.cd-slot', { style: { paddingBottom: 'var(--sec)' } }, clockPanel({ title: 'Then we kept building', line: `The full game’s the same town in 3D. Early access opens on ${EARLY_ACCESS.day}, on ${PLATFORM_WORDS}.` })));
  return { el, meta: { title: 'The Original', description: 'Where Hard Graft started: the original side-scroller, free to play in your browser. The full 3D game is in development for PC, Xbox and PlayStation.', image: TRAILER.still } };
}

