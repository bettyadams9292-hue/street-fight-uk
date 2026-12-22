/** The Game: what Hard Graft is, where it's set and how it plays. Image-led, few words. */
import { BOSSES, FEATURES, PLACES, type Feature } from '../data/content.js';
import { phoneShowcase } from './phoneShow.js';
import { h } from '../lib/dom.js';
import { fighterImg, streetImg } from '../lib/img.js';
import type { Page } from '../lib/router.js';
import { bossGrid, featureGrid, joinButton, nowAndNext, pageHead, playButton, screenshots, trailerBlock } from './shared.js';

const SYSTEMS: Feature[] = [
  { title: 'Learn to fight properly', icon: 'fist', body: 'Mo teaches you the basics, then it\u2019s up to you. Work the pads with a coach at the gyms, or put the hours in on the heavy bag and speed ball at home. Get your timing right and you\u2019ll feel the difference.' },
  { title: 'Bring a crew', icon: 'people', body: 'Hire fighters from the Firm down at the pub. They\u2019ll walk the streets with you, fight at your side and even pay your bail if you get into trouble. They\u2019ll want it back, mind.' },
  { title: 'Look after your money', icon: 'coins', body: 'Cash in your pocket can be stolen, so don\u2019t carry more than you need. The tin at home is safe, and your bank account is there for the rest, at any branch or cash machine in town.' },
  { title: 'A place to call home', icon: 'home', body: 'Start with a house to furnish your way, with a garage for your car and a radio tuned to CaliLabs FM. Earn enough and there are bigger places to buy, all the way up to a mansion.' },
  { title: 'Getting about', icon: 'mapPin', body: 'Walk it, run it, drive your own car, book a Duber or ride the Brack Metro under the town. Just watch yourself on foot: you never know who\u2019s waiting round the next corner.' },
  { title: 'The Arches', icon: 'shield', body: 'Under Kane\u2019s Boxing there\u2019s a fight club with six fighters on the ladder and one fight a night. Make it to the top and the champion, Iron Mick Doherty, will be waiting for you with the belt.' },
];

export function gamePage(): Page {
  const shots = screenshots();
  const el = h('div',
    pageHead('The Game', 'An open-world street fighter set in a modern British town, from Cali Labs.', 1),
    h('section.sec', h('div.wrap.split',
      h('div',
        h('h2.h-sec', 'Start with nothing'),
        h('p.lede', { style: { marginTop: '24px' } }, 'Build your fighter, wake up on Tanner Road Estate and learn to throw a punch from your cousin Mo. From there the town opens up one district at a time, and each one is tougher than the last.'),
        h('p.muted', 'Twenty districts run along the main road from the estate to Hale House, with ten side streets branching off and more towns further out. Each one has its own fights, shops, hidden stashes and a boss who isn\u2019t going to step aside for you.'),
        h('div.controls-row', { style: { marginTop: '28px' } }, joinButton(), playButton())),
      h('div.lineup', { 'aria-hidden': 'true', style: { height: 'clamp(340px, 40vw, 560px)' } }, [1, 3, 5].map((n) => fighterImg(n, '(max-width: 860px) 30vw, 16vw'))),
    )),
    h('section.sec', { 'aria-labelledby': 'trailer-title', style: { paddingTop: 0 } }, h('div.wrap', h('h2.sr', { id: 'trailer-title' }, 'Trailer'), trailerBlock())),
    nowAndNext(),
    PLACES.map((p) => h('figure.town-panel', { style: { margin: 0 } }, streetImg(p.art, ''), h('figcaption.wrap.town-cap', h('h3', p.name), h('p', p.line)))),
    h('section.sec', { 'aria-labelledby': 'play-title' }, h('div.wrap',
      h('h2.h-sec', { id: 'play-title', style: { marginBottom: 'clamp(40px, 6vw, 72px)' } }, 'How it plays'),
      featureGrid(FEATURES.concat(SYSTEMS)),
    )),
    h('section.sec', { 'aria-labelledby': 'boss-title' }, h('div.wrap',
      h('div.sec-head', h('div', h('h2.h-sec', { id: 'boss-title' }, 'Who runs the town'), h('p.lede', { style: { marginTop: '20px' } }, 'The story runs straight through them. Beat each boss to open up more of the town, another Metro station and better gear in every shop.'))),
      bossGrid(BOSSES),
    )),
    h('section.sec.phone-sec', { 'aria-labelledby': 'phone-title' }, h('div.wrap.phone-grid',
      h('div',
        h('h2.h-sec', { id: 'phone-title' }, 'The CaliPhone'),
        h('p.lede', { style: { marginTop: '24px' } }, 'Most of what you do between fights runs through your phone: the map, cabs, your jobs, your bank, your crew and your music.'),
        h('div.controls-row', { style: { marginTop: '28px' } }, h('a.btn.red', { href: '/phone' }, 'See every app'))),
      h('a.cp-link', { href: '/phone', 'aria-label': 'See every app on the CaliPhone' }, phoneShowcase()))),
    shots ? h('section.sec', { 'aria-labelledby': 'shots-title' }, h('div.wrap', h('h2.h-sec', { id: 'shots-title', style: { marginBottom: '36px' } }, 'Screenshots'), shots)) : null,
  );
  return { el, meta: { title: 'The Game', description: 'Hard Graft is an open-world street fighter set in a modern British town, with twenty districts, eight bosses, a Metro, a fight club and a crew of your own.', image: '/img/street-1-1672.webp' } };
}
