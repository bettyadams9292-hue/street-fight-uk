/**
 * The homepage. Cinematic and image-led: the reveal, a few words, the town as stacked full-screen panels, the
 * fighters, how it plays, who runs the town, online, the radio, then the one red field asking you to join.
 */
import { ARTICLES, BOSSES, FEATURES, PLACES } from '../data/content.js';
import { fmtDate, h, icon, reducedMotion } from '../lib/dom.js';
import { fighterImg, logoImg, streetBg, streetImg } from '../lib/img.js';
import type { Page } from '../lib/router.js';
import { phoneShowcase } from './phoneShow.js';
import { currentUser } from '../lib/auth.js';
import { PLAY_URL } from '../config.js';
import { logInHref, signUpHref } from '../lib/join.js';
import { joinBand } from './join.js';
import { bossGrid, featureGrid, joinButton, nowAndNext, playButton } from './shared.js';

/** Logged out, the homepage's main button: an account first, then the game. */
const startButton = (label: string, cls = '.red') => h(`a.btn${cls}`, { href: signUpHref(PLAY_URL) }, label);

export function homePage(): Page {
  const disposers: (() => void)[] = [];
  const el = h('div.home', hero(disposers), intro(), nowAndNext(), town(), bosses(), currentUser() ? null : joinBand('home'), fighters(), plays(), phone(), online(), final());
  return {
    el,
    meta: { title: 'Hard Graft', description: 'Empty pockets, a house on Tanner Road and a town full of people who’d like you to stay there. Hard Graft is a British street-fighting game from Cali Labs. Play the 2D game free.' },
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
      h('p.hero-text', currentUser()
        ? 'You’ve got a house on Tanner Road, empty pockets and a cousin who reckons he can teach you to fight. Brack’s out there. Off you go.'
        : 'You’ve got a house on Tanner Road, empty pockets and a cousin who reckons he can teach you to fight. It costs nothing to start. After that it’s on you.'),
      h('div.hero-ctas', currentUser() ? [playButton(), joinButton('')] : [startButton('Sign up and play free'), h('a.btn', { href: logInHref(PLAY_URL) }, 'Log in')]),
      h('div.hero-links',
        h('a', { href: '#town' }, icon('arrowDown', 18), 'See the town'),
        h('a', { href: '/town' }, icon('mapPin', 18), 'The map'), h('a', { href: '/wiki' }, icon('library', 18), 'How to play'),
      ),
    ),
  );
}

function intro(): HTMLElement {
  return h('section.sec.intro', { 'aria-label': 'Welcome to Hard Graft' }, h('div.wrap',
    h('p', 'Brack’s had the same people running it for years. They weren’t expecting you.'),
    h('p.muted', 'You could keep your head down, pull pints for Ray and get the last bus home. Plenty do. Or you could walk down the High Street like you’ve every right to be there, and see who comes out to disagree. The 2D game’s free, it runs in your browser and there’s nothing to install.'),
  ));
}

/** The town: each district a full-width picture with its name. */
function town(): HTMLElement {
  return h('section.town', { id: 'town', 'aria-labelledby': 'town-title' },
    h('div.town-intro', h('div.wrap.sec-head', { style: { marginBottom: 0 } },
      h('div', h('h2.h-sec', { id: 'town-title' }, 'Welcome to Brack'),
        h('p.lede', { style: { marginTop: '20px' } }, 'Get out there and learn the streets. You’ll soon know which ones not to walk down at night, and why you’ll end up doing it anyway.')),
      h('a.btn', { href: '/town' }, icon('mapPin', 18), 'Unfold the map'))),
    PLACES.map((p) => h('figure.town-panel', { style: { margin: 0 } },
      streetImg(p.art, ''),
      h('figcaption.wrap.town-cap', h('h3', p.name), h('p', p.line)))),
  );
}

function fighters(): HTMLElement {
  return h('section.sec.crew-sec', { 'aria-labelledby': 'crew-title' }, h('div.wrap.crew-grid',
    h('div',
      h('h2.h-sec', { id: 'crew-title' }, 'Who are you, then?'),
      h('p.lede', { style: { marginTop: '24px' } }, 'Pick the face, the haircut, the coat. Get something regrettable done at Ink & Iron. By the time you’ve been round the block a few times, people will know it when they see it.'),
      h('p.muted', 'Mo’ll show you how to throw a punch. Mrs Okafor will show you how to do it properly. When you’re tired of getting jumped on your own, go and see who’s drinking in Weatherspoons. Some of them are for hire.'),
      h('div.controls-row', { style: { marginTop: '28px' } }, currentUser() ? null : startButton('Sign up and make yours'), h('a.textbtn', { href: '/game' }, 'What you’re in for'))),
    h('div.lineup', { 'aria-hidden': 'true' }, [1, 2, 3, 4, 5].map((n) => fighterImg(n, '(max-width: 860px) 30vw, 14vw'))),
  ));
}

function bosses(): HTMLElement {
  return h('section.sec.boss-sec', { 'aria-labelledby': 'boss-title' }, h('div.wrap',
    h('div.sec-head',
      h('div', h('h2.h-sec', { id: 'boss-title' }, 'They’ve heard about you'),
        h('p.lede', { style: { marginTop: '20px' } }, 'Every part of Brack answers to somebody. Put one down and the next street opens up. So does the next problem.'))),
    bossGrid(BOSSES),
  ));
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
      h('span.stamp', 'Coming soon'),
      h('h2', { id: 'online-title' }, 'Then we let everyone in'),
      h('p.lede', 'You’ve only fought the people we put there. When the 3D game lands, so does everybody else, and you’ll walk the same streets as they do. It isn’t ready yet. The account you make today is the one you’ll be walking in with.'),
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
      h('h2.sr', { id: 'final-title' }, 'Play Hard Graft now'),
      h('span.stamp', 'Free in 2D'),
      h('p.lede', 'It’s eight o’clock on Monday morning, the kettle’s on and there are some lads by the garages who want a word. There’s nothing to download and nothing to pay.'),
      h('div.acts', currentUser() ? playButton() : startButton('Sign up and play free'), h('a.btn', { href: '/wiki' }, 'How to play')),
    ),
  );
}
