/** The Game: what Hard Graft is, where it's set and how it plays. Image-led, few words. */
import { BOSSES, FEATURES, PLACES } from '../data/content.js';
import { h } from '../lib/dom.js';
import { fighterImg, streetImg } from '../lib/img.js';
import type { Page } from '../lib/router.js';
import { joinButton, pageHead, playButton, screenshots, trailerBlock } from './shared.js';

const SYSTEMS: { title: string; body: string }[] = [
  { title: 'Fighting styles', body: 'Cousin Mo teaches you the basics. After that it\u2019s pads with a coach at the gyms, and the heavy bag and speed ball at home. Good timing scores. Mashing doesn\u2019t.' },
  { title: 'A crew', body: 'Hire fighters from the Firm at the pub. They walk with you, fight beside you and will pay your bail if it comes to it, at a price.' },
  { title: 'Money', body: 'Cash in your pocket can be taken off you. The tin at home is safe. The bank account moves only at a branch counter or a cash machine.' },
  { title: 'Home', body: 'A house to furnish, a basement for the grow, a garage for the car and a radio tuned to CaliLabs FM.' },
  { title: 'Getting about', body: 'Walk, run, drive your own car, book a Duber or take the Brack Metro. Cross a street on foot and you might get jumped.' },
  { title: 'The Arches', body: 'The fight club under Kane\u2019s Boxing. Six on the ladder, one fight a night, and Iron Mick Doherty holding the belt.' },
];

export function gamePage(): Page {
  const shots = screenshots();
  const el = h('div',
    pageHead('The Game', 'A street-fighting game set in a modern British town. Made by Leeko at Cali Labs.', 1),
    h('section.sec', h('div.wrap.split',
      h('div',
        h('h2.h-sec', 'Start with nothing'),
        h('p.lede', { style: { marginTop: '24px' } }, 'Make your fighter, wake up on Tanner Road Estate and learn to fight from your cousin. The rest of the town opens a district at a time.'),
        h('p.muted', 'Twenty districts run along the main road from the estate to Hale House, with ten side streets off it and more towns out east. Each has its own fights, shops, stashes and somebody in charge.'),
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
      h('div', h('h2.h-sec', { id: 'boss-title' }, 'Who runs the town'), h('p.muted', { style: { marginTop: '18px' } }, 'The story goes through them. Each one you beat opens more of the map, another Metro station and better stock in the shops.')),
      h('ul.boss-list', BOSSES.map((b) => h('li', h('b', b.name), h('span', b.where)))),
    )),
    shots ? h('section.sec', { 'aria-labelledby': 'shots-title' }, h('div.wrap', h('h2.h-sec', { id: 'shots-title', style: { marginBottom: '36px' } }, 'Screenshots'), shots)) : null,
  );
  return { el, meta: { title: 'The Game', description: 'Hard Graft is a street-fighting game set in a modern British town: twenty districts, eight bosses, a Metro, a fight club and a crew of your own.', image: '/img/street-1-1672.webp' } };
}
