/** Boots the site: the shell (navigation, mobile menu, footer, radio player) and the routes. */
import { h, icon } from './lib/dom.js';
import { logoImg, streetBg } from './lib/img.js';
import { go, onNavigate, route, startRouter } from './lib/router.js';
import { communityPage, newThreadPage, threadPage, categoryPage, joinPage } from './pages/community.js';
import { gamePage } from './pages/game.js';
import { homePage } from './pages/home.js';
import { articlePage, newsPage } from './pages/news.js';
import { notFoundPage } from './pages/notfound.js';
import { onlinePage } from './pages/online.js';
import { cartoonsPage } from './pages/cartoons.js';
import { musicPage } from './pages/music.js';
import { storePage } from './pages/store.js';
import { townPage } from './pages/town.js';
import { phonePage } from './pages/phone.js';
import { wikiArticlePage, wikiPage } from './pages/wiki.js';
import { joinButton, playButton } from './pages/shared.js';
import { player } from './radio/player.js';
import { mountPlayer } from './radio/ui.js';

const NAV: [string, string, string][] = [
  ['home', 'Home', '/'],
  ['game', 'The Game', '/game'],
  ['town', 'The Town', '/town'],
  ['phone', 'The Phone', '/phone'],
  ['wiki', 'GraftWiki', '/wiki'],
  ['music', 'Spliffify', '/music'],
  ['cartoons', 'Cartoons', '/cartoons'],
  ['community', 'Community', '/community'],
  ['news', 'News', '/news'],
  ['store', 'Store', '/store'],
];

const MENU_NOTES: Record<string, string> = {
  game: 'What it is', town: 'The map', phone: 'Every app', wiki: 'How to play', music: 'Music', cartoons: 'DopeTV', community: 'The forum', news: 'Updates', store: '£ and lives',
};

function shell(): HTMLElement {
  const links = NAV.map(([id, label, href]) => h('li', h('a', { href, 'data-nav': id }, label)));
  const burger = h('button.icon-btn.nav-burger', { type: 'button', 'aria-label': 'Open the menu', 'aria-expanded': 'false', 'aria-controls': 'mmenu' }, icon('menu', 28));
  const nav = h('header.nav', h('div.wrap',
    h('a.nav-logo', { href: '/', 'aria-label': 'Hard Graft home' }, logoImg('116px', { alt: 'Hard Graft' })),
    h('nav', { 'aria-label': 'Main' }, h('ul.nav-links', links)),
    h('div.nav-acts', playButton(true), joinButton('.red.small', 'Join')),
    burger,
  ));

  const closeB = h('button.icon-btn', { type: 'button', 'aria-label': 'Close the menu' }, icon('close', 28));
  const mmenu = h('div.mmenu', { id: 'mmenu', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Menu', hidden: true },
    h('div.mmenu-art', { style: { backgroundImage: streetBg(2) }, 'aria-hidden': 'true' }),
    h('div.mmenu-top', h('a.nav-logo', { href: '/', 'aria-label': 'Hard Graft home' }, logoImg('116px', { alt: 'Hard Graft' })), closeB),
    h('nav', { 'aria-label': 'Main' }, h('ol', NAV.map(([id, label, href]) => h('li', h('a', { href, 'data-nav': id }, label, MENU_NOTES[id] ? h('small', MENU_NOTES[id]) : null))))),
    h('div.mmenu-acts', joinButton(), playButton()),
  );

  const setMenu = (open: boolean) => {
    if (open) mmenu.hidden = false;
    requestAnimationFrame(() => mmenu.classList.toggle('open', open));
    document.body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    if (open) closeB.focus();
    else {
      setTimeout(() => !mmenu.classList.contains('open') && (mmenu.hidden = true), 250);
      if (mmenu.contains(document.activeElement)) burger.focus();
    }
  };
  burger.addEventListener('click', () => setMenu(true));
  closeB.addEventListener('click', () => setMenu(false));
  mmenu.addEventListener('click', (e) => (e.target as Element).closest('a') && setMenu(false));
  mmenu.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setMenu(false);
    if (e.key === 'Tab') {
      const f = [...mmenu.querySelectorAll<HTMLElement>('a, button')];
      if (e.shiftKey && document.activeElement === f[0]) (e.preventDefault(), f[f.length - 1].focus());
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) (e.preventDefault(), f[0].focus());
    }
  });
  matchMedia('(min-width: 1241px)').addEventListener('change', (m) => m.matches && setMenu(false));

  // Over the home hero the bar is clear; once you scroll it goes solid.
  const onScroll = () => nav.classList.toggle('solid', scrollY > 40);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  onNavigate((_, current) => {
    document.body.classList.toggle('on-home', current === 'home');
    document.body.classList.toggle('in-sp', current === 'music');
    document.querySelectorAll<HTMLAnchorElement>('[data-nav]').forEach((a) => {
      if (a.dataset.nav === current) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  });

  const frag = h('div');
  frag.append(nav, mmenu);
  return frag;
}

function footer(): HTMLElement {
  const col = (title: string, items: [string, string][]) =>
    h('div', h('h2', title), h('ul', items.map(([label, href]) => h('li', h('a', { href }, label)))));
  return h('footer.footer', h('div.wrap',
    h('div.footer-grid',
      h('div',
        logoImg('170px', { class: 'footer-logo', loading: 'lazy' }),
        h('p.muted', 'A street-fighting game set in a British town, made by Cali Labs.')),
      col('The game', [['About the game', '/game'], ['The Town', '/town'], ['The Phone', '/phone'], ['GraftWiki', '/wiki'], ['Hard Graft Online', '/online'], ['Store', '/store'], ['News', '/news']]),
      col('Watch and listen', [['Cartoons', '/cartoons'], ['Spliffify', '/music'], ['Search music', '/music/search'], ['Your Library', '/music/library']]),
      col('Community', [['Join', '/join'], ['Forum', '/community'], ['Bug reports', '/community/c/bugs'], ['Suggestions', '/community/c/suggestions'], ['Community rules', '/community/t/welcome']]),
    ),
    h('div.footer-base',
      h('p', `\u00a9 ${new Date().getFullYear()} Cali Labs. Hard Graft is a Cali Labs game. All music original.`),
      h('p', 'Type: Big Shoulders and Inter, under the SIL Open Font Licence.'),
    ),
  ));
}

function boot(): void {
  const app = document.getElementById('app')!;
  const view = document.getElementById('view')!;
  app.prepend(shell());
  app.append(footer());
  const playerHost = h('div');
  app.append(playerHost);
  mountPlayer(playerHost);
  void player;

  route('/', 'home', homePage);
  route('/game', 'game', gamePage);
  route('/online', 'game', onlinePage);
  route('/town', 'town', townPage);
  route('/map', 'town', () => (queueMicrotask(() => go('/town', true)), townPage()));
  route('/phone', 'phone', phonePage);
  route('/wiki', 'wiki', wikiPage);
  route('/wiki/:id', 'wiki', (p) => wikiArticlePage(p.id));
  route('/store', 'store', storePage);
  route('/music', 'music', () => musicPage('home'));
  route('/music/search', 'music', () => musicPage('search'));
  route('/music/library', 'music', () => musicPage('library'));
  route('/music/liked', 'music', () => musicPage('liked'));
  route('/music/recent', 'music', () => musicPage('recent'));
  route('/music/:kind/:id', 'music', (p) => musicPage(p.kind, p.id));
  route('/cartoons', 'cartoons', cartoonsPage);
  // The old radio addresses still work.
  const moved = (to: string) => () => (queueMicrotask(() => go(to, true)), musicPage('home'));
  route('/radio', 'music', moved('/music'));
  route('/radio/browse/:section', 'music', (p) => moved(p.section === 'favourites' ? '/music/liked' : p.section === 'recent' ? '/music/recent' : p.section === 'yours' ? '/music/library' : '/music')());
  route('/radio/:kind/:id', 'music', (p) => moved(`/music/${p.kind}/${p.id}`)());
  route('/join', 'community', joinPage);
  route('/community', 'community', communityPage);
  route('/community/c/:id', 'community', (p) => categoryPage(p.id));
  route('/community/c/:id/new', 'community', (p) => newThreadPage(p.id));
  route('/community/t/:id', 'community', (p) => threadPage(p.id));
  route('/news', 'news', newsPage);
  route('/news/:slug', 'news', (p) => articlePage(p.slug));
  startRouter(view, notFoundPage);
}

boot();
