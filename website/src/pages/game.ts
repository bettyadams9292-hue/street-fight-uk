/** The Game: what Hard Graft is, where it's set and how it plays. Image-led, few words. */
import { FEATURES, type Feature } from '../data/content.js';
import { EARLY_ACCESS } from '../config.js';
import { clockPanel, PLATFORM_WORDS } from './countdown.js';
import { phoneShowcase } from './phoneShow.js';
import { h } from '../lib/dom.js';
import { fighterImg } from '../lib/img.js';
import { bossSwiper, townSwiper } from './townSwiper.js';
import type { Page } from '../lib/router.js';
import { featureGrid, joinButton, nowAndNext, pageHead, playButton, screenshots, trailerBlock } from './shared.js';

const SYSTEMS: Feature[] = [
  { title: 'Put the hours in', icon: 'fist', body: 'Mo gets you as far as not falling over. After that it’s the pads at the gym, or the heavy bag at home until the neighbours complain. It’s all timing. You can’t buy it, and you can tell who’s tried.' },
  { title: 'Don’t go alone', icon: 'people', body: 'The Firm drink in Weatherspoons most days, and they’re for hire. They’ll walk with you, scrap with you and pay your bail if it comes to it. They’ll want it back, with a bit on top.' },
  { title: 'Watch your pockets', icon: 'coins', body: 'What’s in your pocket belongs to you until somebody bigger says otherwise. Bank it, or put it in the biscuit tin at home. Nobody’s ever robbed the tin.' },
  { title: 'Your own front door', icon: 'home', body: 'It’s a terrace on Tanner Road with somebody else’s taste in furniture, and it’s yours. Sort it out. Then have a look at the mansions on Ashcombe Park and feel bad about it.' },
  { title: 'Getting home’s your problem', icon: 'mapPin', body: 'A Duber will drop you at the door. The Metro’s cheaper. Walking’s free, and some nights you’ll find out why.' },
  { title: 'Down the cellar', icon: 'shield', body: 'Under Sully’s old gym there’s a place called the Scrap Yard. One fight a night, six names on the card, and Iron Mick Doherty at the top of it with a belt he’s not planning on giving you.' },
];

export function gamePage(): Page {
  const shots = screenshots();
  const el = h('div',
    pageHead('The Game', 'You against Brack. Brack’s had a head start.', 1),
    h('section.sec', h('div.wrap.split',
      h('div',
        h('h2.h-sec', 'It starts at home'),
        h('p.lede', { style: { marginTop: '24px' } }, 'You wake up on Tanner Road with nothing in the fridge and your cousin Mo at the door. He wants to teach you to throw a punch. By dinnertime you’ll have needed it.'),
        h('p.muted', 'It’s one road, all the way from the estate to the gates of Hale House. People have tried to walk it. There are twenty districts in between, and you’ll have to ask somebody’s permission at most of them. Or don’t ask.'),
        h('div.controls-row', { style: { marginTop: '28px' } }, joinButton(), playButton())),
      h('div.lineup', { 'aria-hidden': 'true', style: { height: 'clamp(340px, 40vw, 560px)' } }, [1, 3, 5].map((n) => fighterImg(n, '(max-width: 860px) 30vw, 16vw'))),
    )),
    h('section.sec', { 'aria-labelledby': 'trailer-title', style: { paddingTop: 0 } }, h('div.wrap', h('h2.sr', { id: 'trailer-title' }, 'Trailer'), trailerBlock())),
    h('div.wrap.cd-slot', clockPanel({ title: 'Then it gets bigger', line: `The same town in full 3D, and you can walk round the back of it. Early access opens on ${EARLY_ACCESS.day}, on ${PLATFORM_WORDS}.` })),
    nowAndNext(),
    h('section.town', { 'aria-label': 'Places in Brack' }, townSwiper()),
    h('section.sec', { 'aria-labelledby': 'play-title' }, h('div.wrap',
      h('h2.h-sec', { id: 'play-title', style: { marginBottom: 'clamp(40px, 6vw, 72px)' } }, 'What you’re in for'),
      featureGrid(FEATURES.concat(SYSTEMS)),
    )),
    h('section.sec', { 'aria-labelledby': 'boss-title' }, h('div.wrap',
      h('div.sec-head', h('div', h('h2.h-sec', { id: 'boss-title' }, 'Who you’ll be dealing with'), h('p.lede', { style: { marginTop: '20px' } }, 'You can’t go round them. Beat one and the shutters go up on another Metro station, the map gets a bit bigger, and somebody further down the road hears your name.')))),
      bossSwiper()),
    h('section.sec.phone-sec', { 'aria-labelledby': 'phone-title' }, h('div.wrap.phone-grid',
      h('div',
        h('h2.h-sec', { id: 'phone-title' }, 'The CaliPhone'),
        h('p.lede', { style: { marginTop: '24px' } }, 'It’s got the way there, the cab home and whatever the Evening Echo’s printed about you this time.'),
        h('div.controls-row', { style: { marginTop: '28px' } }, h('a.btn.red', { href: '/phone' }, 'Have a go on it'))),
      h('a.cp-link', { href: '/phone', 'aria-label': 'See every app on the CaliPhone' }, phoneShowcase()))),
    shots ? h('section.sec', { 'aria-labelledby': 'shots-title' }, h('div.wrap', h('h2.h-sec', { id: 'shots-title', style: { marginBottom: '36px' } }, 'Screenshots'), shots)) : null,
  );
  return { el, meta: { title: 'The Game', description: 'One road, twenty districts and somebody in charge of most of them. Hard Graft is a street-fighting game set in Brack, a British town that wasn’t expecting you. Early access opens 15 October 2027.', image: '/img/street-1-1672.webp' } };
}
