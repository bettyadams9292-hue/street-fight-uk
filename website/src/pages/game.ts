/** The Game: what Hard Graft is, where it's set and how it plays. Image-led, few words. */
import { FEATURES, type Feature } from '../data/content.js';
import { EARLY_ACCESS, RELEASE } from '../config.js';
import { clockPanel, PLATFORM_WORDS } from './countdown.js';
import { h } from '../lib/dom.js';
import { fighterImg } from '../lib/img.js';
import { bossSwiper } from './townSwiper.js';
import type { Page } from '../lib/router.js';
import { entryList, joinButton, ledger, pageHead, screenshots } from './shared.js';
import { buyLink, fullGame, originalSection } from './versions.js';

const SYSTEMS: Feature[] = [
  { title: 'Seven ways to fight', group: 'fight', icon: 'fist', body: 'Street, boxing, kickboxing, Muay Thai, karate, wrestling and jiu-jitsu. Mo teaches you enough to get by. Mrs Okafor at Fists First teaches you why your shins hurt.' },
  { title: 'Ten for hire', group: 'people', icon: 'people', body: 'They drink in Weatherspoons. Shaz Patel’s yours for £250. Old Reg wants £1,800 and won’t entertain you until you’ve beaten the Ratcatcher. If you get arrested, one of them can put up your bail. You’ll owe them a quarter on top.' },
  { title: 'The biscuit tin', group: 'money', icon: 'coins', body: 'Go down in the street and you’ll lose cash out of your pocket. Put it in the bank, or in the tin at home. Nobody in Brack has ever robbed the tin.' },
  { title: 'Wyvern Hall has six bedrooms', group: 'money', icon: 'home', body: 'You start in a terrace with somebody else’s sofa in it. Wrongmove has twenty more places on its books, from a studio flat on your own estate to mansions behind the gates of Ashcombe Park. Live in them or let them out.' },
  { title: 'Train every ninety seconds', group: 'people', icon: 'mapPin', body: 'That’s the Metro, once you’ve got the station open. A Duber’s £2.40 a mile. You can walk for nothing, and there’s a small chance on every street that you’ll wish you hadn’t.' },
  { title: 'Under Hard Knocks', group: 'fight', icon: 'shield', body: 'Sully’s gym has a cellar called the Scrap Yard. There’s one fight a night and six names on the card. Get through all six and Iron Mick Doherty puts his belt up, with £3,000 on top.' },
];

/** How it plays, in three parts (the ledger, shared.ts). */
const PARTS: [NonNullable<Feature['group']>, string][] = [['fight', 'The fighting'], ['money', 'The money'], ['people', 'The town']];

export function gamePage(): Page {
  const disposers: (() => void)[] = [];
  const shots = screenshots();
  const el = h('div',
    pageHead('The Game', 'A British street-fighting game about getting off Tanner Road.', 1),
    h('section.sec', h('div.wrap.split',
      h('div',
        h('h2.h-sec', 'Mo’s at the door'),
        h('p.lede', { style: { marginTop: '24px' } }, 'He’s your cousin, it’s eight in the morning and he’s come round to teach you to fight. He’s seen who’s stood by the garages.'),
        h('p.muted', 'The High Street’s next, and the Gaffer takes money off anyone who walks down it. Get past him and there’s an old champion with a gym, a market trader who turns out to know karate, and a nightclub owner who’d like to settle things on her own dance floor. They get harder. So do you.'),
        h('div.controls-row', { style: { marginTop: '28px' } }, buyLink(), joinButton('', 'Sign up free'))),
      h('div.lineup', { 'aria-hidden': 'true', style: { height: 'clamp(340px, 40vw, 560px)' } }, [1, 3, 5].map((n) => fighterImg(n, '(max-width: 860px) 30vw, 16vw'))),
    )),
    fullGame(disposers),
    h('section.sec', { 'aria-labelledby': 'play-title' }, h('div.wrap',
      h('h2.h-sec', { id: 'play-title', style: { marginBottom: 'clamp(40px, 6vw, 72px)' } }, 'How it plays'),
      PARTS.map(([id, name]) => ledger([h('h3.lg-name', name)], entryList(FEATURES.concat(SYSTEMS).filter((f) => f.group === id)), '.part')),
    )),
    h('section.sec', { 'aria-labelledby': 'boss-title' }, h('div.wrap',
      h('div.sec-head', h('div', h('h2.h-sec', { id: 'boss-title' }, 'They all fight differently'), h('p.lede', { style: { marginTop: '20px' } }, 'Simone kicks, Dean Pryce boxes and the Underground King does jiu-jitsu. Beat one and the next part of town opens up.')))),
      bossSwiper()),
    shots ? h('section.sec', { 'aria-labelledby': 'shots-title' }, h('div.wrap', h('h2.h-sec', { id: 'shots-title', style: { marginBottom: '36px' } }, 'Screenshots'), shots)) : null,
    h('div.wrap.cd-slot', clockPanel({ title: 'Early access', line: `Opens at midday on ${EARLY_ACCESS.day}, on ${PLATFORM_WORDS}. Full release ${RELEASE}.` })),
    originalSection(),
  );
  return { el, dispose: () => disposers.forEach((d) => d()), meta: { title: 'The Game', description: 'It’s eight in the morning, your cousin Mo’s at the door and there are lads by the garages. Hard Graft is a British street-fighting game, in development in 3D for PC, PlayStation and Xbox.', image: '/img/street-1-1672.webp' } };
}
