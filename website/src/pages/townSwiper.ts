/** The town and the people who run it, each a swiper (swiper.ts). On the homepage and The Game. */
import { BOSSES, PLACES } from '../data/content.js';
import { h, icon } from '../lib/dom.js';
import { fighterImg, streetImg } from '../lib/img.js';
import { painting } from '../lib/painting.js';
import { swiper } from './swiper.js';

const SIZES = '(max-width: 640px) 160vw, 90vw';

export const townSwiper = (): HTMLElement => swiper(PLACES.map((p) => ({
  name: p.name,
  el: h('figure.town-panel', painting(p.art, { sizes: SIZES }), h('figcaption.town-cap', h('h3', p.name), h('p', p.line))),
})), 'place', 'Places in Brack');

/** Each boss a silhouette lit red in front of the street they hold, saying their own line from the game (Micky W's was written for the site, to Leeko's brief). */
export const bossSwiper = (): HTMLElement => swiper(BOSSES.map((b, i) => ({
  name: b.name,
  el: h('figure.town-panel.boss-panel',
    h('div.bc-bg', { 'aria-hidden': 'true' }, streetImg(b.art, '', SIZES)),
    h('div.bc-lift', { 'aria-hidden': 'true' }, fighterImg((i % 5) + 1, '(max-width: 640px) 60vw, 30vw', { class: 'bc-fig' })),
    h('figcaption.town-cap', b.final ? h('span.stamp', 'Final boss') : null, h('p.bc-where', icon('mapPin', 16), b.where), h('h3', b.name), h('p', b.line))),
})), 'boss', 'Who runs Brack');
