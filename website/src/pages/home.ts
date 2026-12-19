/** The homepage: the reveal, then the town, the game, online, the radio, the community, the news. */
import { ARTICLES, ART, BOSSES, FEATURES, NUMBERS, PLACES } from '../data/content.js';
import { CATEGORIES, community, GROUPS } from '../community/store.js';
import { fmtDate, h, icon, reducedMotion } from '../lib/dom.js';
import type { Page } from '../lib/router.js';
import { latest, playable } from '../radio/catalogue.js';
import { player } from '../radio/player.js';
import { trackList } from '../radio/ui.js';
import { img, openTrailer, playButton } from './shared.js';

export function homePage(): Page {
  const disposers: (() => void)[] = [];
  const el = h('div.home',
    hero(disposers),
    welcome(),
    world(),
    gameplay(),
    online(),
    radio(),
    communityBlock(),
    news(),
    final(),
  );
  return {
    el,
    meta: { title: 'Hard Graft', description: 'An unforgiving British open-world experience. Build your name, find your place and make your mark.' },
    dispose: () => disposers.forEach((d) => d()),
  };
}

function hero(disposers: (() => void)[]): HTMLElement {
  const frames = ART.streets.map((src, i) =>
    h('img', { src, alt: '', class: i === 0 ? 'on' : '', loading: i === 0 ? 'eager' : 'lazy', fetchpriority: i === 0 ? 'high' : 'low', decoding: 'async', width: 1672, height: 941 }));
  const crew = h('div.hero-crew', { 'aria-hidden': 'true' },
    [1, 0, 2, 3, 4].map((i) => h('img', { src: ART.fighters[i], alt: '', decoding: 'async' })));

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

    // The crew drifts a little against the scroll: one layer of parallax, transform only.
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const y = Math.min(scrollY, innerHeight);
        crew.style.translate = `0 ${y * 0.12}px`;
      });
    };
    addEventListener('scroll', onScroll, { passive: true });
    disposers.push(() => removeEventListener('scroll', onScroll));
  }

  return h('section.hero', { 'aria-labelledby': 'hero-title' },
    h('div.hero-art', { 'aria-hidden': 'true' }, frames),
    crew,
    h('div.wrap.hero-copy',
      h('img.hero-logo', { src: ART.logo, alt: 'Hard Graft', width: 900, height: 548, fetchpriority: 'high' }),
      h('h1', { id: 'hero-title' }, 'The streets don\u2019t play fair.'),
      h('p.hero-text', 'An unforgiving British open-world experience. Build your name, find your place and make your mark.'),
      h('div.hero-ctas', playButton()),
      h('div.hero-links',
        h('a', { href: '#world' }, icon('arrowDown', 18), 'Explore the world'),
        h('button', { type: 'button', on: { click: openTrailer } }, icon('play', 16), 'Watch the trailer'),
        h('a', { href: '/radio' }, icon('radio', 18), 'Hard Graft Radio'),
      ),
    ),
  );
}

function welcome(): HTMLElement {
  return h('section.sec', { 'aria-labelledby': 'welcome-title' }, h('div.wrap',
    h('div.welcome',
      h('h2', { id: 'welcome-title' }, 'Welcome to Hard Graft. Nobody\u2019s handing you anything.'),
      h('div',
        h('p.lede', 'You start on Tanner Road Estate with nothing but your hands and a cousin who can teach you to use them.'),
        h('p.muted', 'From there it\u2019s a whole British town: the high street and the back alleys, the docks, the Neon Mile and the Metro underneath it all. Fight for it, work for it, or find another way. Every district keeps score.'),
        h('a.btn.small', { href: '/game' }, 'About the game'),
      ),
    ),
    h('ul.counts', NUMBERS.map(([n, label]) => h('li', h('b', n), h('span', label)))),
  ));
}

function world(): HTMLElement {
  const rail = h('div.world-rail', { tabindex: '0', 'aria-label': 'Places in Hard Graft, scroll sideways' },
    PLACES.map((p) => h('figure.place', img(p.art, '', { width: 1672, height: 941 }), h('figcaption', h('h3', p.name), h('p', p.line)))));
  const by = (dir: number) => rail.scrollBy({ left: dir * rail.clientWidth * 0.8, behavior: reducedMotion() ? 'auto' : 'smooth' });
  return h('section.sec.world', { id: 'world', 'aria-labelledby': 'world-title' },
    h('div.wrap', h('div.sec-head',
      h('h2.h-sec', { id: 'world-title' }, 'Explore the world'),
      h('div.rail-nav',
        h('button.l', { type: 'button', 'aria-label': 'Previous place', on: { click: () => by(-1) } }, icon('arrowDown', 22)),
        h('button.r', { type: 'button', 'aria-label': 'Next place', on: { click: () => by(1) } }, icon('arrowDown', 22))),
    )),
    rail,
  );
}

function gameplay(): HTMLElement {
  return h('section.sec', { 'aria-labelledby': 'features-title' }, h('div.wrap',
    h('div.sec-head', h('h2.h-sec', { id: 'features-title' }, 'How it plays'), h('a.textbtn', { href: '/game' }, 'Everything in the game')),
    h('div.features', FEATURES.map((f) => h('article.feature', h('h3', f.title), h('p', f.body)))),
    h('div.bosses',
      h('div', h('h3.h-sub', 'Eight to put down'), h('p.muted', { style: { marginTop: '16px' } }, 'Each district answers to someone. Beat them and the next part of town opens up.')),
      h('ul.boss-list', BOSSES.map((b) => h('li', h('b', b.name), h('span', b.where)))),
    ),
  ));
}

function online(): HTMLElement {
  return h('section.online-band', { 'aria-labelledby': 'online-title' },
    h('div.bg', { style: { backgroundImage: `url("${ART.streets[2]}")` }, 'aria-hidden': 'true' }),
    img(ART.fighters[3], '', { class: 'fig b', 'aria-hidden': 'true' }),
    img(ART.fighters[2], '', { class: 'fig', 'aria-hidden': 'true' }),
    h('div.wrap',
      h('span.stamp', 'Coming soon'),
      h('h2', { id: 'online-title' }, 'Your streets. Your crew. Your rules.'),
      h('p.lede', 'The world doesn\u2019t stop when you log off. Take your character online, enter shared worlds and prove yourself against other players.'),
      h('div.online-actions', h('a.btn', { href: '/online' }, 'Hard Graft Online'), h('span.muted', 'No servers are live yet.')),
    ),
  );
}

function radio(): HTMLElement {
  const fresh = latest().filter((t) => t.playable).slice(0, 5);
  return h('section.sec', { 'aria-labelledby': 'radio-title' }, h('div.wrap.radio-teaser',
    h('div',
      h('h2.h-sec', { id: 'radio-title' }, 'Hard Graft Radio'),
      h('p.lede', { style: { marginTop: '22px' } }, 'Every original track from the game, free to stream. Grime, UK rap and the songs that play on CaliLabs FM.'),
      h('div.controls-row', { style: { marginTop: '28px' } },
        h('button.btn.red', { type: 'button', on: { click: () => player.playList(playable(), null, 'All tracks') } }, icon('play', 18), 'Play everything'),
        h('a.btn', { href: '/radio' }, 'Open the radio')),
      h('div.cover-stack', { 'aria-hidden': 'true' }, fresh.slice(0, 3).map((t) => img(t.art, '', { width: 512, height: 512 }))),
    ),
    h('div',
      h('h3.h-sub', { style: { marginBottom: '18px' } }, 'Latest releases'),
      trackList(fresh, 'Latest releases'),
      h('p', { style: { marginTop: '18px' } }, h('a.textbtn', { href: '/radio/browse/latest' }, 'All the latest releases')),
    ),
  ));
}

function communityBlock(): HTMLElement {
  const groups = GROUPS.slice(0, 4);
  return h('section.sec', { 'aria-labelledby': 'community-title' }, h('div.wrap',
    h('div.sec-head', h('h2.h-sec', { id: 'community-title' }, 'Community'), h('a.btn.small', { href: '/community' }, 'Go to the forum')),
    h('div.split', { style: { alignItems: 'start' } },
      h('div',
        h('p.lede', 'Talk tactics, share what you\u2019ve found, report what\u2019s broken and tell us what the game is missing.'),
        h('p.muted', `${CATEGORIES.length} boards across ${GROUPS.length} sections, from Tips & Tricks to Crews & Rivalries.`),
      ),
      h('ul.cat-list', groups.map((g) => {
        const c = g.categories[0];
        const n = community.threads(null, 'active').filter((t) => g.categories.some((x) => x.id === t.category)).length;
        return h('li.cat', { style: { gridTemplateColumns: 'minmax(0,1fr) auto' } },
          h('div', h('a.cat-name', { href: `/community/c/${c.id}` }, g.name), h('p', g.categories.map((x) => x.name).join(', '))),
          h('span.cat-count', h('b', String(n)), n === 1 ? 'thread' : 'threads'));
      })),
    ),
  ));
}

function news(): HTMLElement {
  const [first, ...rest] = ARTICLES;
  return h('section.sec', { 'aria-labelledby': 'news-title' }, h('div.wrap',
    h('div.sec-head', h('h2.h-sec', { id: 'news-title' }, 'Latest news'), h('a.textbtn', { href: '/news' }, 'All news and updates')),
    h('a.news-feature', { href: `/news/${first.slug}` },
      h('div.img', img(first.image, '', { width: 1672, height: 941 })),
      h('div', h('div.news-meta', h('span.cat', first.category), h('time', { datetime: first.date }, fmtDate(first.date))), h('h3', first.title), h('p', first.summary))),
    h('ul.news-grid', rest.slice(0, 3).map(newsCard)),
  ));
}

export function newsCard(a: (typeof ARTICLES)[number]): HTMLElement {
  return h('li.news-card', h('a', { href: `/news/${a.slug}` },
    h('div.img', img(a.image, '', { width: 800, height: 500 })),
    h('div.news-meta', h('span.cat', a.category), h('time', { datetime: a.date }, fmtDate(a.date))),
    h('h3', a.title),
    h('p', a.summary)));
}

function final(): HTMLElement {
  return h('section.sec.final', { 'aria-labelledby': 'final-title' },
    h('div.bg', { style: { backgroundImage: `url("${ART.streets[0]}")` }, 'aria-hidden': 'true' }),
    h('div.wrap',
      img(ART.logo, 'Hard Graft', { class: 'logo', width: 900, height: 548 }),
      h('h2.sr', { id: 'final-title' }, 'Hard Graft is coming soon'),
      h('span.stamp', 'Coming soon'),
      h('p.lede', 'No release date yet. When there is one, it\u2019s announced on the News page first.'),
      h('div.acts', h('a.btn.red', { href: '/news' }, 'Follow the news'), h('a.btn', { href: '/radio' }, 'Listen while you wait')),
    ),
  );
}
