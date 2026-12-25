/**
 * The homepage. Cinematic and image-led: the reveal, a few words, the full game in 3D, the town in a swiper, the
 * fighters, how it plays, who runs the town, online, the original in its place, then the way in. The clock to
 * early access runs across the foot of the first screen (pages/countdown.ts).
 */
import { ARTICLES, FEATURES } from '../data/content.js';
import { fmtDate, h, icon, reducedMotion } from '../lib/dom.js';
import { fighterImg, logoImg, streetBg, streetImg } from '../lib/img.js';
import type { Page } from '../lib/router.js';
import { phoneShowcase } from './phoneShow.js';
import { currentUser } from '../lib/auth.js';
import { ONLINE_LIVE, PLAY_URL } from '../config.js';
import { playHref, signUpHref } from '../lib/join.js';
import { bossSwiper, townSwiper } from './townSwiper.js';
import { heroClock } from './countdown.js';
import { joinBand } from './join.js';
import { featureGrid, joinButton } from './shared.js';
import { buyLink, fullGame, originalSection } from './versions.js';

/** Sign up, then on to the original, for anyone logged out. */
const startButton = (label: string, cls = '') => h(`a.btn${cls}`, { href: signUpHref(PLAY_URL) }, label);

export function homePage(): Page {
  const disposers: (() => void)[] = [];
  const el = h('div.home', hero(disposers), intro(), fullGame(), town(), bosses(), currentUser() ? null : joinBand('home'), fighters(), plays(), phone(), online(), originalSection(), final());
  return {
    el,
    meta: { title: 'Hard Graft', description: 'Empty pockets, a house on Tanner Road and a town full of people who’d like you to stay there. Hard Graft is a British street-fighting game from Cali Labs. In development in 3D for PC, Xbox and PlayStation. Early access opens 15 October 2027.' },
    dispose: () => disposers.forEach((d) => d()),
  };
}

function hero(disposers: (() => void)[]): HTMLElement {
  const frames = [1, 2, 3, 4].map((n, i) => streetImg(n, '', '100vw', { class: i === 0 ? 'on' : '', loading: i === 0 ? 'eager' : 'lazy', fetchpriority: i === 0 ? 'high' : 'low' }));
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
    // (No scroll-linked movement: it stutters on iPhones.)
  }

  return h('section.hero', { 'aria-labelledby': 'hero-title' },
    h('div.hero-art', { 'aria-hidden': 'true' }, frames),
    crew,
    h('div.wrap.hero-copy',
      logoImg('(max-width: 760px) 72vw, 30vw', { class: 'hero-logo', fetchpriority: 'high' }),
      h('h1', { id: 'hero-title' }, 'Nobody owes you anything.'),
      h('p.hero-text', 'Empty pockets, a house on Tanner Road and a whole town that’d like you to stay there. We’re building it in 3D, for PC, Xbox and PlayStation.'),
      h('div.hero-ctas', h('a.btn.red', { href: '#full' }, 'See it in 3D'), PLAY_URL ? h('a.textbtn', { href: playHref() }, 'Play the original free') : null),
    ),
    heroClock(),
  );
}

function intro(): HTMLElement {
  return h('section.sec.intro', { 'aria-label': 'Welcome to Hard Graft' }, h('div.wrap',
    h('p', 'Brack’s had the same people running it for years. They weren’t expecting you.'),
    h('p.muted', 'You could keep your head down, pull pints for Ray and get the last bus home. Plenty do. Or you could walk down the High Street like you’ve every right to be there, and see who comes out to disagree. That’s Hard Graft. It started out in a browser, going left to right down one long road, and it’s grown a bit since.'),
  ));
}

/** The town: a swiper of its places. */
function town(): HTMLElement {
  return h('section.town', { id: 'town', 'aria-labelledby': 'town-title' },
    h('div.town-intro', h('div.wrap.sec-head', { style: { marginBottom: 0 } },
      h('div', h('h2.h-sec', { id: 'town-title' }, 'Welcome to Brack'),
        h('p.lede', { style: { marginTop: '20px' } }, 'Get out there and learn the streets. You’ll soon know which ones not to walk down at night, and why you’ll end up doing it anyway.')),
      h('a.btn', { href: '/town' }, icon('mapPin', 18), 'Unfold the map'))),
    townSwiper(),
  );
}

function fighters(): HTMLElement {
  return h('section.sec.crew-sec', { 'aria-labelledby': 'crew-title' }, h('div.wrap.crew-grid',
    h('div',
      h('h2.h-sec', { id: 'crew-title' }, 'Who are you, then?'),
      h('p.lede', { style: { marginTop: '24px' } }, 'Pick the face, the haircut, the coat. Get something regrettable done at Ink & Iron. By the time you’ve been round the block a few times, people will know it when they see it.'),
      h('p.muted', 'Mo’ll show you how to throw a punch. Mrs Okafor will show you how to do it properly. When you’re tired of getting jumped on your own, go and see who’s drinking in Weatherspoons. Some of them are for hire.'),
      h('div.controls-row', { style: { marginTop: '28px' } }, h('a.textbtn', { href: '/game' }, 'What you’re in for'))),
    h('div.lineup', { 'aria-hidden': 'true' }, [1, 2, 3, 4, 5].map((n) => fighterImg(n, '(max-width: 860px) 30vw, 14vw'))),
  ));
}

function bosses(): HTMLElement {
  return h('section.sec.boss-sec', { 'aria-labelledby': 'boss-title' }, h('div.wrap',
    h('div.sec-head',
      h('div', h('h2.h-sec', { id: 'boss-title' }, 'They’ve heard about you'),
        h('p.lede', { style: { marginTop: '20px' } }, 'Every part of Brack answers to somebody. Put one down and the next street opens up. So does the next problem.')))),
    bossSwiper());
}

function plays(): HTMLElement {
  return h('section.sec', { 'aria-labelledby': 'plays-title' }, h('div.wrap',
    h('div.sec-head', h('div',
      h('h2.h-sec', { id: 'plays-title' }, 'What you’ll get up to'),
      h('p.lede', { style: { marginTop: '20px' } }, 'Nobody’s going to hand you a list of things to do. These are the sort of days you’ll have.')),
      h('a.textbtn', { href: '/wiki' }, 'How to play')),
    featureGrid(FEATURES),
  ));
}

function online(): HTMLElement {
  return h('section.online-band', { 'aria-labelledby': 'online-title' },
    h('div.bg', { style: { backgroundImage: streetBg(3) }, 'aria-hidden': 'true' }),
    fighterImg(4, '30vw', { class: 'fig b', 'aria-hidden': 'true' }),
    fighterImg(3, '40vw', { class: 'fig', 'aria-hidden': 'true' }),
    h('div.wrap',
      h('span.stamp', ONLINE_LIVE ? 'Servers live' : 'On its way'),
      h('h2', { id: 'online-title' }, 'Then we let everyone in'),
      h('p.lede', 'You’ve only fought the people we put there. The full game’s for everybody else as well, and you’ll be walking the same streets as they do. It isn’t ready yet. The account you make today is the one you’ll be walking in with.'),
      h('div.online-actions', currentUser() ? null : startButton('Sign up free'), h('a.btn', { href: '/online' }, 'What we’re building')),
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
  return h('section.sec.phone-sec', { 'aria-labelledby': 'phone-title' }, h('div.wrap.phone-grid',
    h('div',
      h('h2.h-sec', { id: 'phone-title' }, 'You’ve got a text from Mo'),
      h('p.lede', { style: { marginTop: '24px' } }, 'It’ll be about a job, or he’ll want feeding. Everything in Brack goes through your CaliPhone: the cab home, the bail money, the houses you can’t afford yet and whatever the paper’s saying about you.'),
      h('div.controls-row', { style: { marginTop: '28px' } }, h('a.btn.red', { href: '/phone' }, 'Have a go on it'))),
    h('a.cp-link', { href: '/phone', 'aria-label': 'See every app on the CaliPhone' }, phoneShowcase()),
  ));
}

function final(): HTMLElement {
  return h('section.sec.final', { 'aria-labelledby': 'final-title' },
    h('div.bg', { style: { backgroundImage: streetBg(1) }, 'aria-hidden': 'true' }),
    h('div.wrap',
      logoImg('(max-width: 760px) 82vw, 620px', { class: 'logo', loading: 'lazy' }),
      h('h2.h-sec', { id: 'final-title' }, 'Your streets are waiting'),
      h('p.lede', 'It’s eight o’clock on Monday morning, the kettle’s on and there are some lads by the garages who want a word.'),
      h('div.acts', buyLink(), currentUser() ? joinButton('') : startButton('Sign up free')),
    ),
  );
}
