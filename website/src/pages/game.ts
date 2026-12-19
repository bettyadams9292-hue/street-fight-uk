/** The Game: what Hard Graft is, where it's set and how it plays. Image-led, few words. */
import { BOSSES, FEATURES, PLACES } from '../data/content.js';
import { h } from '../lib/dom.js';
import { fighterImg, streetImg } from '../lib/img.js';
import type { Page } from '../lib/router.js';
import { joinButton, pageHead, playButton, screenshots, trailerBlock } from './shared.js';

const SYSTEMS: { title: string; body: string }[] = [
  { title: 'Fighting styles', body: 'Learn with Cousin Mo, then train at the gyms: pads with the coach, the heavy bag and the speed ball at home. Timing scores, mashing doesn\u2019t.' },
  { title: 'Your crew', body: 'Hire fighters from the Firm in the pub. They walk with you, fight beside you and will bail you out, for a price.' },
  { title: 'Money', body: 'Pocket cash can be taken off you. The tin at home is safe. The bank is moved at a branch or a cash machine.' },
  { title: 'Home', body: 'A house to furnish, a basement for the grow, a garage for the car and a radio that plays CaliLabs FM.' },
  { title: 'Getting about', body: 'Walk it, run it, drive your own car, book a Duber or take the Brack Metro. Every street crossed on foot is a chance to get jumped.' },
  { title: 'The Arches', body: 'A fight club under Kane\u2019s Boxing. Six on the ladder, one fight a night, and Iron Mick Doherty holding the belt.' },
];

export function gamePage(): Page {
  const shots = screenshots();
  const el = h('div',
    pageHead('The Game', 'A gritty open-world street fighter set in a modern British town. Created by Leeko.', 1),
    h('section.sec', h('div.wrap.split',
      h('div',
        h('h2.h-sec', 'Start with nothing'),
        h('p.lede', { style: { marginTop: '24px' } }, 'Make your fighter, wake up on Tanner Road Estate and learn to throw a punch. Then the town opens up one district at a time.'),
        h('p.muted', 'Twenty districts run along the main road from the estate to Hale House, with ten side streets off it and six more towns out east. Each has its own fights, shops, stashes and someone in charge.'),
        h('div.controls-row', { style: { marginTop: '28px' } }, joinButton(), playButton())),
      h('div.lineup', { 'aria-hidden': 'true', style: { height: 'clamp(340px, 40vw, 560px)' } }, [1, 3, 5].map((n) => fighterImg(n, '(max-width: 860px) 30vw, 16vw'))),
    )),
    h('section.sec', { 'aria-labelledby': 'trailer-title', style: { paddingTop: 0 } }, h('div.wrap', h('h2.sr', { id: 'trailer-title' }, 'Trailer'), trailerBlock())),
    PLACES.map((p) => h('figure.town-panel', { style: { margin: 0 } }, streetImg(p.art, ''), h('figcaption.wrap.town-cap', h('h3', p.name), h('p', p.line)))),
    h('section.sec', { 'aria-labelledby': 'play-title' }, h('div.wrap',
      h('h2.h-sec', { id: 'play-title', style: { marginBottom: 'clamp(40px, 6vw, 72px)' } }, 'How it plays'),
      h('ul.plays', FEATURES.concat(SYSTEMS).map((f) => h('li', h('h3', f.title), h('p', f.body)))),
    )),
    h('section.sec', { 'aria-labelledby': 'boss-title' }, h('div.wrap.bosses',
      h('div', h('h2.h-sec', { id: 'boss-title' }, 'Who runs the town'), h('p.muted', { style: { marginTop: '18px' } }, 'The story runs through them. Each one you beat opens more of the map, more of the Metro and better stock in the shops.')),
      h('ul.boss-list', BOSSES.map((b) => h('li', h('b', b.name), h('span', b.where)))),
    )),
    shots ? h('section.sec', { 'aria-labelledby': 'shots-title' }, h('div.wrap', h('h2.h-sec', { id: 'shots-title', style: { marginBottom: '36px' } }, 'Screenshots'), shots)) : null,
  );
  return { el, meta: { title: 'The Game', description: 'Hard Graft is a gritty open-world street fighter set in a modern British town: twenty districts, eight bosses, a Metro, a fight club and your own crew.', image: '/img/street-1-1672.webp' } };
}
