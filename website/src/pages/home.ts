/**
 * The homepage. Cinematic and image-led: the reveal, a few words, the town as stacked full-screen panels, the
 * fighters, how it plays, who runs the town, online, the radio, then the one red field asking you to join.
 */
import { ARTICLES, BOSSES, FEATURES, PLACES } from '../data/content.js';
import { community, GROUPS } from '../community/store.js';
import { fmtDate, h, icon, reducedMotion } from '../lib/dom.js';
import { fighterImg, logoImg, streetBg, streetImg } from '../lib/img.js';
import type { Page } from '../lib/router.js';
import { latest } from '../radio/catalogue.js';
import { player } from '../radio/player.js';
import { spliffLogo, trackList } from '../radio/ui.js';
import { joinButton, playButton } from './shared.js';

export function homePage(): Page {
  const disposers: (() => void)[] = [];
  const el = h('div.home', hero(disposers), intro(), town(), fighters(), plays(), online(), radio(), cartoons(), join(), news(), final());
  return {
    el,
    meta: { title: 'Hard Graft', description: 'Hard Graft is a street-fighting game set in a British town, by Cali Labs. Start on Tanner Road Estate with nothing and work your way up. Play it in your browser.' },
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
      h('p.hero-text', 'A street-fighting game set in a British town. You start on Tanner Road Estate with no money and no name, and work your way up a district at a time.'),
      h('div.hero-ctas', joinButton(), playButton()),
      h('div.hero-links',
        h('a', { href: '#town' }, icon('arrowDown', 18), 'See the town'),
        h('a', { href: '/music' }, icon('radio', 18), 'Spliffify'), h('a', { href: '/cartoons' }, icon('play', 18), 'Cartoons'),
      ),
    ),
  );
}

function intro(): HTMLElement {
  return h('section.sec.intro', { 'aria-label': 'Welcome to Hard Graft' }, h('div.wrap',
    h('p', 'Twenty districts along one main road, ten side streets off it, a Metro underneath and a radio station on every phone. You start at the bottom of all of it.'),
    h('p.muted', 'How you get up is your business. Fight, pull pints, run jobs for the wrong people or buy into a launderette. Each district keeps track of what you did there.'),
  ));
}

/** The town: each district a full-width picture with its name. */
function town(): HTMLElement {
  return h('section.town', { id: 'town', 'aria-labelledby': 'town-title' },
    h('div.town-intro', h('div.wrap', h('h2.h-sec', { id: 'town-title' }, 'The town'))),
    PLACES.map((p) => h('figure.town-panel', { style: { margin: 0 } },
      streetImg(p.art, ''),
      h('figcaption.wrap.town-cap', h('h3', p.name), h('p', p.line)))),
  );
}

function fighters(): HTMLElement {
  return h('section.sec.crew-sec', { 'aria-labelledby': 'crew-title' }, h('div.wrap.crew-grid',
    h('div',
      h('h2.h-sec', { id: 'crew-title' }, 'Build your fighter'),
      h('p.lede', { style: { marginTop: '24px' } }, 'Pick the face, the build, the hair and the clothes, add ink and jewellery, then let Cousin Mo teach you to throw a punch.'),
      h('p.muted', 'After that it\u2019s training: pads at the gyms and the heavy bag at home. Hire a crew from the pub, and dress properly, because kit and jewellery change your stats.'),
      h('a.textbtn', { href: '/game' }, 'More about the game')),
    h('div.lineup', { 'aria-hidden': 'true' }, [1, 2, 3, 4, 5].map((n) => fighterImg(n, '(max-width: 860px) 30vw, 14vw'))),
  ));
}

function plays(): HTMLElement {
  return h('section.sec', { 'aria-labelledby': 'plays-title' }, h('div.wrap',
    h('h2.h-sec', { id: 'plays-title', style: { marginBottom: 'clamp(40px, 6vw, 72px)' } }, 'How it plays'),
    h('ul.plays', FEATURES.map((f) => h('li', h('h3', f.title), h('p', f.body)))),
    h('div.bosses', { style: { marginTop: 'var(--sec)' } },
      h('div', h('h2.h-sub', 'Who runs the town'), h('p.muted', { style: { marginTop: '16px' } }, 'Each district answers to somebody. Beat them and the next part of town opens, along with its Metro station and better stock in the shops.')),
      h('ul.boss-list', BOSSES.map((b) => h('li', h('b', b.name), h('span', b.where))))),
  ));
}

function online(): HTMLElement {
  return h('section.online-band', { 'aria-labelledby': 'online-title' },
    h('div.bg', { style: { backgroundImage: streetBg(3) }, 'aria-hidden': 'true' }),
    fighterImg(4, '30vw', { class: 'fig b', 'aria-hidden': 'true' }),
    fighterImg(3, '40vw', { class: 'fig', 'aria-hidden': 'true' }),
    h('div.wrap',
      h('span.stamp', 'Coming soon'),
      h('h2', { id: 'online-title' }, 'Online is next'),
      h('p.lede', 'We\u2019re working on an online mode, where the fighter you made in the story walks into a shared town with other players. It isn\u2019t playable yet.'),
      h('div.online-actions', h('a.btn', { href: '/online' }, 'Read the plans')),
    ),
  );
}

function radio(): HTMLElement {
  const fresh = latest().filter((t) => t.playable);
  const lead = fresh[0];
  return h('section.sec', { 'aria-labelledby': 'radio-title' }, h('div.wrap',
    h('div.sec-head', h('h2', { id: 'radio-title' }, h('a.sp-home-logo', { href: '/music' }, spliffLogo(300))), h('a.textbtn', { href: '/music' }, 'Open Spliffify')),
    h('div.radio-band',
      lead ? h('div',
        h('button.cover-play', { type: 'button', 'aria-label': `Play ${lead.title} by ${lead.artist}`, on: { click: () => player.playList(fresh, lead.id, 'Latest releases') } },
          h('img', { src: lead.art, alt: '', width: 512, height: 512, loading: 'lazy' }), h('span.go', icon('play', 30))),
        h('p.cover-cap', h('b', lead.title), `${lead.artist}. Out ${lead.released ? fmtDate(lead.released) : 'now'} on CaliLabs FM.`)) : null,
      h('div',
        h('p.lede', { style: { marginBottom: '28px' } }, 'Every song from the game, free to stream on Spliffify. No adverts and no sign-up.'),
        trackList(fresh.slice(1, 7), 'Latest releases'),
      ),
    ),
  ));
}

function cartoons(): HTMLElement {
  return h('section.sec.cartoon-band', { 'aria-labelledby': 'cartoons-title' }, h('div.wrap',
    h('div.sec-head', h('h2.h-sec', { id: 'cartoons-title' }, 'Cartoons'), h('a.textbtn', { href: '/cartoons' }, 'Open the guide')),
    h('a.cartoon-teaser', { href: '/cartoons' },
      h('span.ct-tv', { 'aria-hidden': 'true' }, h('span.ct-screen', h('img', { src: '/img/brand/dopetv-2-480.webp', alt: '', loading: 'lazy' }), h('b', '2'))),
      h('span.ct-text', h('b', 'Series 1 is out'), h('span', 'All ten episodes, from Di Fish to Di Scotland, on eight DopeTV channels that run all day. Tune in, or start from episode one.')))));
}

function join(): HTMLElement {
  const threads = community.threads(null, 'active');
  return h('section.sec.join-band', { 'aria-labelledby': 'join-title' }, h('div.wrap.join-grid',
    h('div',
      h('h2', { id: 'join-title' }, 'Join the community'),
      h('p.lede', 'Tell us what works, what\u2019s broken and what the game is missing. Players, listeners and the people making it, on one forum.'),
      h('div.controls-row', joinButton('.light'), h('a.btn', { href: '/community' }, 'Have a look first'))),
    h('ul.join-boards', GROUPS.slice(0, 4).map((g) => {
      const n = threads.filter((t) => g.categories.some((c) => c.id === t.category)).length;
      return h('li', h('a', { href: `/community/c/${g.categories[0].id}` }, h('b', g.name), h('span', n ? `${n} ${n === 1 ? 'thread' : 'threads'}` : 'Start the first thread')));
    })),
  ));
}

function news(): HTMLElement {
  return h('section.sec', { 'aria-labelledby': 'news-title' }, h('div.wrap',
    h('div.sec-head', h('h2.h-sec', { id: 'news-title' }, 'Latest news'), h('a.textbtn', { href: '/news' }, 'All news')),
    h('ul.news-grid', ARTICLES.slice(0, 3).map(newsCard)),
  ));
}

export function newsCard(a: (typeof ARTICLES)[number]): HTMLElement {
  return h('li.news-card', h('a', { href: `/news/${a.slug}` },
    h('div.img', h('img', { src: a.image, alt: '', loading: 'lazy', decoding: 'async', width: 800, height: 500 })),
    h('div.news-meta', h('span.cat', a.category), h('time', { datetime: a.date }, fmtDate(a.date))),
    h('h3', a.title),
    h('p', a.summary)));
}

function final(): HTMLElement {
  return h('section.sec.final', { 'aria-labelledby': 'final-title' },
    h('div.bg', { style: { backgroundImage: streetBg(1) }, 'aria-hidden': 'true' }),
    h('div.wrap',
      logoImg('(max-width: 760px) 82vw, 620px', { class: 'logo', loading: 'lazy' }),
      h('h2.sr', { id: 'final-title' }, 'Play Hard Graft now'),
      h('span.stamp', 'Playable now'),
      h('p.lede', 'It runs in your browser, on a phone or a computer. We\u2019re still building it, so it changes most weeks.'),
      h('div.acts', playButton(), joinButton('', 'Join the community')),
    ),
  );
}
