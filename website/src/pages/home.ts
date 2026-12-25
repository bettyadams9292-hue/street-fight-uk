/**
 * The homepage. Cinematic and image-led: the reveal, a few words, the full game in 3D, the town in a swiper, the
 * fighters, how it plays, who runs the town, online, the original in its place, then the way in. The clock to
 * early access runs across the foot of the first screen (pages/countdown.ts).
 */
import { ARTICLES, FEATURES } from '../data/content.js';
import { fmtDate, h, icon, reducedMotion } from '../lib/dom.js';
import { fighterImg, logoImg, streetBg } from '../lib/img.js';
import { lean } from '../lib/motion.js';
import { painting, rain } from '../lib/painting.js';
import type { Page } from '../lib/router.js';
import { phoneShowcase } from './phoneShow.js';
import { currentUser } from '../lib/auth.js';
import { ONLINE_LIVE, PLAY_URL } from '../config.js';
import { playHref, signUpHref } from '../lib/join.js';
import { bossSwiper, townSwiper } from './townSwiper.js';
import { heroClock } from './countdown.js';
import { joinBand } from './join.js';
import { entryList, joinButton, ledger } from './shared.js';
import { buyLink, fullGame, originalSection } from './versions.js';

/** Sign up, then on to the original, for anyone logged out. */
const startButton = (label: string, cls = '') => h(`a.btn${cls}`, { href: signUpHref(PLAY_URL) }, label);

export function homePage(): Page {
  const disposers: (() => void)[] = [];
  const el = h('div.home', hero(disposers), intro(), fullGame(disposers), town(), bosses(), currentUser() ? null : joinBand('home'), fighters(), plays(), phone(), online(), originalSection(), final());
  return {
    el,
    meta: { title: 'Hard Graft', description: 'The Gaffer says the High Street’s his, and you’ll pay to walk it. Hard Graft is a British street-fighting game from Cali Labs, in development in 3D for PC, PlayStation and Xbox. Early access opens 15 October 2027.' },
    dispose: () => disposers.forEach((d) => d()),
  };
}

function hero(disposers: (() => void)[]): HTMLElement {
  const frames = [1, 2, 3, 4].map((n, i) => painting(n, { eager: i === 0, cls: i === 0 ? 'on' : '' }));
  const crew = h('div.hero-crew', { 'aria-hidden': 'true' },
    [2, 1, 3, 4, 5].map((n, i) => fighterImg(n, '(max-width: 760px) 40vw, 22vw', { loading: i >= 1 && i <= 3 ? 'eager' : 'lazy' })));

  // The streets crossfade slowly, like the game's own title screen. Off with reduced motion or a hidden tab.
  if (!reducedMotion()) {
    let at = 0;
    const timer = setInterval(() => {
      if (document.hidden) return;
      frames[at].classList.remove('on');
      at = (at + 1) % frames.length;
      frames[at].classList.add('on');
    }, 7000);
    disposers.push(() => clearInterval(timer));
  }

  const el = h('section.hero', { 'aria-labelledby': 'hero-title' },
    h('div.hero-art', { 'aria-hidden': 'true' }, frames),
    crew,
    rain(),
    h('div.wrap.hero-copy',
      logoImg('(max-width: 760px) 72vw, 30vw', { class: 'hero-logo', fetchpriority: 'high' }),
      h('h1', { id: 'hero-title' }, 'Whose street is it?'),
      h('p.hero-text', 'The Gaffer says it’s his, and you’ll pay to walk down it. Hard Graft is a British street-fighting game, in development for PC, PlayStation and Xbox.'),
      h('div.hero-ctas', h('a.btn.red', { href: '#full' }, 'See the game'), PLAY_URL ? h('a.textbtn', { href: playHref() }, 'Play the original free') : null),
    ),
    heroClock(),
  );
  disposers.push(lean(el));
  return el;
}

/** The walk home: the terraces at night, the camera going down them as you scroll, with the first words over it. */
function intro(): HTMLElement {
  return h('section.intro.walk', { 'aria-label': 'About Hard Graft' }, h('div.walk-stage', painting(3), rain(), h('div.walk-bars', { 'aria-hidden': 'true' }, h('i'), h('i')), h('div.wrap',
    h('p', 'You’ve got a terraced house, a cousin called Mo and a fight to get to by dinnertime.'),
    h('p.muted', 'The house is on Tanner Road, at the wrong end of a town called Brack. Every street past yours has somebody in charge of it. Beat them and you can walk through. Lose, and whoever put you down goes through your pockets.'),
  )));
}

/** The town: a swiper of its places. */
function town(): HTMLElement {
  return h('section.town', { id: 'town', 'aria-labelledby': 'town-title' },
    h('div.town-intro', h('div.wrap.sec-head', { style: { marginBottom: 0 } },
      h('div', h('h2.h-sec', { id: 'town-title' }, 'Know your way round'),
        h('p.lede', { style: { marginTop: '20px' } }, 'Twenty districts, starting with the garages at the end of your road. The pub’s only round the corner, if nobody stops you.')),
      h('a.btn', { href: '/town' }, icon('mapPin', 18), 'See the whole map'))),
    townSwiper(),
  );
}

function fighters(): HTMLElement {
  return h('section.sec.crew-sec', { 'aria-labelledby': 'crew-title' }, h('div.wrap.crew-grid',
    h('div',
      h('h2.h-sec', { id: 'crew-title' }, 'Who are you, then?'),
      h('p.lede', { style: { marginTop: '24px' } }, 'You choose the face. Vinny at Peaky Barbers sorts the hair, and Shaz at Ink & Iron will put a full sleeve on you if you’ve got the money. What people call you after that depends on what you do.'),
      h('p.muted', 'You won’t have to do it on your own, either. Ten of the regulars in Weatherspoons are for hire. Tank Riley wants £1,200 up front. Jonno won’t take money: put him on his back and he’s yours.'),
      h('div.controls-row', { style: { marginTop: '28px' } }, h('a.textbtn', { href: '/game' }, 'More about the game'))),
    h('div.lineup', { 'aria-hidden': 'true' }, [1, 2, 3, 4, 5].map((n) => fighterImg(n, '(max-width: 860px) 30vw, 14vw'))),
  ));
}

function bosses(): HTMLElement {
  return h('section.sec.boss-sec', { 'aria-labelledby': 'boss-title' }, h('div.wrap',
    h('div.sec-head',
      h('div', h('h2.h-sec', { id: 'boss-title' }, 'Nine people who’d rather you stayed in'),
        h('p.lede', { style: { marginTop: '20px' } }, 'Sully Kane was a champion once and still moves like one. The Ratcatcher wants you on the floor. Big Lenny brings a chain, and when that’s not working he rings the night shift.')))),
    bossSwiper());
}

function plays(): HTMLElement {
  return h('section.sec', { 'aria-labelledby': 'plays-title' }, h('div.wrap',
    ledger([
      h('h2.h-sec', { id: 'plays-title' }, 'Don’t mash the buttons'),
      h('p.lede', 'It’s a proper fighting game, so timing wins. The rest of the week’s up to you.'),
      h('a.textbtn', { href: '/wiki' }, 'How to play'),
    ], entryList(FEATURES))));
}

function online(): HTMLElement {
  return h('section.online-band', { 'aria-labelledby': 'online-title' },
    h('div.ob-bg', { 'aria-hidden': 'true' }, h('div.bg', { style: { backgroundImage: streetBg(3) } })),
    h('div.ob-fig.back', { 'aria-hidden': 'true' }, fighterImg(4, '30vw', { class: 'fig b' })),
    h('div.ob-fig', { 'aria-hidden': 'true' }, fighterImg(3, '40vw', { class: 'fig' })),
    h('div.wrap',
      h('span.stamp', ONLINE_LIVE ? 'Servers live' : 'On its way'),
      h('h2', { id: 'online-title' }, 'Then we let everyone in'),
      h('p.lede', 'Online play comes with the full game. The lad squaring up to you outside Weatherspoons could be sat at home in Leeds.'),
      h('div.online-actions', currentUser() ? null : startButton('Sign up free'), h('a.btn', { href: '/online' }, 'How online will work')),
    ),
  );
}





export function newsCard(a: (typeof ARTICLES)[number]): HTMLElement {
  return h('li.news-card', h('a', { href: `/news/${a.slug}` },
    h('div.img', h('img', { src: a.image, alt: '', loading: 'lazy', decoding: 'async', width: 800, height: 500 })),
    h('div.news-meta', h('span.cat', a.category), h('time', { datetime: a.date }, fmtDate(a.date))),
    h('h3', a.title),
    h('p', a.summary)));
}

function phone(): HTMLElement {
  return h('section.sec.phone-sec', { 'aria-labelledby': 'phone-title' }, h('div.wrap.phone-grid.phone-first',
    h('div',
      h('h2.h-sec', { id: 'phone-title' }, 'You’ve got a text from Mo'),
      h('p.lede', { style: { marginTop: '24px' } }, 'He wants to know if you’ve eaten. Under that there’s a job with a clock on it, and the Evening Echo’s run a story you’d rather they hadn’t. This is the phone your fighter carries, and you can use it here.'),
      h('div.controls-row', { style: { marginTop: '28px' } }, h('a.btn.red', { href: '/phone' }, 'Have a go on it'))),
    h('a.cp-link', { href: '/phone', 'aria-label': 'See every app on the CaliPhone' }, phoneShowcase()),
  ));
}

function final(): HTMLElement {
  return h('section.sec.final', { 'aria-labelledby': 'final-title' },
    h('div.bg', { 'aria-hidden': 'true' }, painting(1)),
    h('div.wrap',
      logoImg('(max-width: 760px) 82vw, 620px', { class: 'logo', loading: 'lazy' }),
      h('h2.h-sec', { id: 'final-title' }, 'Come and have a go'),
      h('p.lede', 'The Gaffer’s on the High Street and he’s not shifting for anybody. Get the full game early, or play the original free and have a crack at him tonight.'),
      h('div.acts', buyLink(), currentUser() ? joinButton('') : startButton('Sign up free')),
    ),
  );
}
