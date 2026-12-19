/** The Game: what Hard Graft is, where it's set and how it plays. */
import { ART, BOSSES, FEATURES, PLACES } from '../data/content.js';
import { h } from '../lib/dom.js';
import type { Page } from '../lib/router.js';
import { img, pageHead, playButton, screenshots, trailerBlock } from './shared.js';

const SYSTEMS: [string, string][] = [
  ['Fighting styles', 'Learn with Cousin Mo, then train at the gyms. Pads with the coach, the heavy bag and the speed ball at home. Each game rewards timing, not mashing.'],
  ['Your crew', 'Hire fighters from the Firm in the pub. They walk with you, fight beside you and will bail you out, for a price.'],
  ['Money', 'Pocket cash can be taken off you. The tin at home is safe. The bank is moved at a branch or a cash machine, Califax or Lloyd\u2019s THC.'],
  ['Home', 'A house to furnish, a basement for the grow, a garage for the car and a radio that plays CaliLabs FM.'],
  ['Getting about', 'Walk it, run it, drive your own car, ring Duber or take the Brack Metro. Every street crossed on foot is a chance to get jumped.'],
  ['The Arches', 'A fight club under Kane\u2019s Boxing. Six on the ladder, one fight a night, and Iron Mick Doherty holding the belt.'],
];

export function gamePage(): Page {
  const el = h('div',
    pageHead('The Game', 'A gritty open-world street fighter set in a modern British town. Created by Leeko.', ART.streets[0]),
    h('section.sec', h('div.wrap.split',
      h('div',
        h('h2.h-sub', 'Start with nothing'),
        h('p.lede', { style: { marginTop: '20px' } }, 'Make your fighter, wake up on Tanner Road Estate and learn to throw a punch. Then the town opens up one district at a time.'),
        h('p.muted', 'Twenty districts run along the main road from the estate to Hale House, with ten side streets off it and six more towns out east. Each district has its own fights, shops, stashes and someone in charge. Put them down and the next stretch is yours to walk into.'),
        h('div.controls-row', { style: { marginTop: '28px' } }, playButton()),
      ),
      h('div.crew-row', { 'aria-hidden': 'true' }, [0, 2, 4].map((i) => img(ART.fighters[i], ''))),
    )),
    h('section.sec', { 'aria-labelledby': 'trailer-title' }, h('div.wrap',
      h('h2.h-sec', { id: 'trailer-title', style: { marginBottom: '36px' } }, 'Trailer'),
      trailerBlock(),
    )),
    h('section.sec', { 'aria-labelledby': 'places-title' }, h('div.wrap',
      h('h2.h-sec', { id: 'places-title', style: { marginBottom: '36px' } }, 'The town'),
      h('div.places-grid', PLACES.map((p) => h('figure.place', img(p.art, '', { width: 1672, height: 941 }), h('figcaption', h('h3', p.name), h('p', p.line))))),
    )),
    h('section.sec', { 'aria-labelledby': 'play-title' }, h('div.wrap',
      h('h2.h-sec', { id: 'play-title', style: { marginBottom: '36px' } }, 'How it plays'),
      h('div.features', FEATURES.concat(SYSTEMS.map(([title, body]) => ({ title, body }))).map((f) => h('article.feature', h('h3', f.title), h('p', f.body)))),
    )),
    h('section.sec', { 'aria-labelledby': 'boss-title' }, h('div.wrap.bosses', { style: { marginTop: 0 } },
      h('div', h('h2.h-sec', { id: 'boss-title' }, 'Who runs the town'), h('p.muted', { style: { marginTop: '18px' } }, 'The story runs through them. Each one you beat opens more of the map, more of the Metro and better stock in the shops.')),
      h('ul.boss-list', BOSSES.map((b) => h('li', h('b', b.name), h('span', b.where)))),
    )),
    h('section.sec', { 'aria-labelledby': 'shots-title' }, h('div.wrap',
      h('h2.h-sec', { id: 'shots-title', style: { marginBottom: '36px' } }, 'Screenshots'),
      screenshots(),
    )),
  );
  return { el, meta: { title: 'The Game', description: 'Hard Graft is a gritty open-world street fighter set in a modern British town: twenty districts, eight bosses, a Metro, a fight club and your own crew.', image: ART.streets[0] } };
}
