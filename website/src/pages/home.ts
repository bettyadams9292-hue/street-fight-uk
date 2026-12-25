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
    meta: { title: 'Hard Graft', description: 'Hard Graft is an open-world street fighter set in a British town, from Cali Labs. Start with nothing on Tanner Road Estate and fight your way to the top. Make a free account and play the 2D game in your browser while we build it in 3D.' },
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
      h('h1', { id: 'hero-title' }, 'Earn every street.'),
      h('p.hero-text', currentUser()
        ? 'Welcome to Tanner Road. You\u2019ve got no money, no name and a cousin who\u2019s promised to teach you how to throw a punch. Everything else in this town, you\u2019ll have to earn.'
        : 'You\u2019ve got no money, no name and a cousin who\u2019s promised to teach you how to throw a punch. Make a free account and you can start on Tanner Road tonight.'),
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
    h('p', 'One main road. Twenty districts. Somebody in charge of every one of them.'),
    h('p.muted', 'Hard Graft is an open-world street fighter set in a British town that never sits still. Fight your way up, make your money however you like, and watch the town change its mind about you as you go. The side-scroller on this site is free: make an account and it runs in your browser, on your phone or your computer. The 3D version is on its way, and your account will be waiting for it.'),
  ));
}

/** The town: each district a full-width picture with its name. */
function town(): HTMLElement {
  return h('section.town', { id: 'town', 'aria-labelledby': 'town-title' },
    h('div.town-intro', h('div.wrap.sec-head', { style: { marginBottom: 0 } },
      h('div', h('h2.h-sec', { id: 'town-title' }, 'Welcome to Brack'),
        h('p.lede', { style: { marginTop: '20px' } }, 'Twenty districts along one main road, ten side streets, a Metro underneath and six more towns out east. Here are a few of the places you\u2019ll get to know once you\u2019ve signed up.')),
      h('a.btn', { href: '/town' }, icon('mapPin', 18), 'Explore the map'))),
    PLACES.map((p) => h('figure.town-panel', { style: { margin: 0 } },
      streetImg(p.art, ''),
      h('figcaption.wrap.town-cap', h('h3', p.name), h('p', p.line)))),
  );
}

function fighters(): HTMLElement {
  return h('section.sec.crew-sec', { 'aria-labelledby': 'crew-title' }, h('div.wrap.crew-grid',
    h('div',
      h('h2.h-sec', { id: 'crew-title' }, 'Build your fighter'),
      h('p.lede', { style: { marginTop: '24px' } }, 'Choose your face, your build, your hair and your clothes, then finish the look with tattoos and a bit of jewellery. Your cousin Mo will teach you the basics. The rest is down to you.'),
      h('p.muted', 'Train at the town\u2019s gyms and on the heavy bag at home to get faster and stronger. Hire a crew from the pub to watch your back. And dress well, because the right clothes and jewellery give you a real edge in a fight.'),
      h('div.controls-row', { style: { marginTop: '28px' } }, currentUser() ? null : startButton('Sign up and make yours'), h('a.textbtn', { href: '/game' }, 'More about the game'))),
    h('div.lineup', { 'aria-hidden': 'true' }, [1, 2, 3, 4, 5].map((n) => fighterImg(n, '(max-width: 860px) 30vw, 14vw'))),
  ));
}

function bosses(): HTMLElement {
  return h('section.sec.boss-sec', { 'aria-labelledby': 'boss-title' }, h('div.wrap',
    h('div.sec-head',
      h('div', h('h2.h-sec', { id: 'boss-title' }, 'Meet the people who run it'),
        h('p.lede', { style: { marginTop: '20px' } }, 'Every district answers to somebody, and every one of them is standing in your way. Beat a boss and their part of town opens up, with a new Metro station and better gear in the shops.'))),
    bossGrid(BOSSES),
  ));
}

function plays(): HTMLElement {
  return h('section.sec', { 'aria-labelledby': 'plays-title' }, h('div.wrap',
    h('div.sec-head', h('div',
      h('h2.h-sec', { id: 'plays-title' }, 'How it plays'),
      h('p.lede', { style: { marginTop: '20px' } }, 'Fight, earn, explore and build a name for yourself. Here\u2019s what a day in town looks like.')),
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
      h('h2', { id: 'online-title' }, 'Online is coming'),
      h('p.lede', 'We\u2019re building an online mode where the fighter from your story walks into a shared town full of real players. It arrives with the 3D game. It isn\u2019t ready yet, but the account you make today is the one you\u2019ll use when it is.'),
      h('div.online-actions', currentUser() ? null : startButton('Sign up free'), h('a.btn', { href: '/online' }, 'See what\u2019s planned')),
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
      h('h2.h-sec', { id: 'phone-title' }, 'Your life is on your phone'),
      h('p.lede', { style: { marginTop: '24px' } }, 'Your fighter carries a CaliPhone, and it runs everything: maps and cabs, your bank, your jobs, your crew, Spliffify for your music and a browser full of the town\u2019s own websites.'),
      h('div.controls-row', { style: { marginTop: '28px' } }, h('a.btn.red', { href: '/phone' }, 'See every app'))),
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
      h('p.lede', 'No download, nothing to install and nothing to pay. Make a free account and the 2D game runs right in your browser on your phone or computer, and it\u2019s the best way to get to know the town before the 3D version arrives.'),
      h('div.acts', currentUser() ? playButton() : startButton('Sign up and play free'), h('a.btn', { href: '/wiki' }, 'How to play')),
    ),
  );
}
