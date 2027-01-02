/** Boots the site: the shell (navigation, mobile menu, footer, radio player) and the routes. */
import { skyline } from './lib/skyline.js';
import { h, icon, toast } from './lib/dom.js';
import { logoImg, streetBg } from './lib/img.js';
import { go, onNavigate, route, startRouter } from './lib/router.js';
import { communityPage, newThreadPage, threadPage, categoryPage, joinPage } from './pages/community.js';
import { adminPage, type Section } from './pages/admin.js';
import { amAdmin } from './lib/staff.js';
import { countTraffic } from './lib/traffic.js';
import { rememberPlayed } from './lib/played.js';
import { accountPage, activatePage, forgotPage, logInPage, resetPage, signUpPage } from './pages/account.js';
import { arrival, authChanged, currentUser, init as initAuth, ready as authReady, signOut } from './lib/auth.js';
import { gamePage } from './pages/game.js';
import { homePage } from './pages/home.js';
import { articlePage, newsPage } from './pages/news.js';
import { notFoundPage } from './pages/notfound.js';
import { onlinePage } from './pages/online.js';
import { cartoonsPage } from './pages/cartoons.js';
import { musicPage } from './pages/music.js';
import { storePage, thanksPage } from './pages/store.js';
import { townPage } from './pages/town.js';
import { phonePage } from './pages/phone.js';
import { wikiArticlePage, wikiPage } from './pages/wiki.js';
import { inviteVisitors, siteBand } from './pages/join.js';
import { announceBar, joinButton, stripClock } from './pages/shared.js';
import { buyLink, originalPage } from './pages/versions.js';
import { footerClock } from './pages/countdown.js';
import { player } from './radio/player.js';
import { mountPlayer } from './radio/ui.js';

const NAV: [string, string, string][] = [
  ['home', 'Home', '/'],
  ['game', 'The Game', '/game'],
  ['town', 'The Town', '/town'],
  ['phone', 'The CaliPhone', '/phone'],
  ['wiki', 'GraftWiki', '/wiki'],
  ['original', 'The Original', '/original'],
  ['music', 'Spliffify', '/music'],
  ['cartoons', 'Cartoons', '/cartoons'],
  ['community', 'Community', '/community'],
  ['news', 'News', '/news'],
  ['store', 'Store', '/store'],
];

const MENU_NOTES: Record<string, string> = {
  game: 'PC and console', town: 'The map', phone: 'Every app', wiki: 'How to play', original: 'Play free', music: 'Music', cartoons: 'DopeTV', community: 'The forum', news: 'Updates', store: '£ and lives',
};

/** The bar's Features menu: everything about the game itself, under one button. */
const FEATURES: [string, string, string, string][] = [
  ['game', 'The Game', '/game', 'Coming to PC and console'],
  ['town', 'The Town', '/town', 'The map, and who runs each street'],
  ['phone', 'The CaliPhone', '/phone', 'Pick it up and have a go'],
  ['wiki', 'GraftWiki', '/wiki', 'How to get by round here'],
  ['original', 'The Original', '/original', 'Where it began. Free to play'],
];
const IN_FEATURES = new Set(FEATURES.map(([id]) => id));

/** A place in the phone's menu. */
const menuLink = ([id, label, href]: [string, string, string]) => h('li', h('a', { href, 'data-nav': id }, label, MENU_NOTES[id] ? h('small', MENU_NOTES[id]) : null));

function featuresMenu(): HTMLElement {
  const btn = h('button.nav-feat', { type: 'button', 'aria-expanded': 'false', 'aria-controls': 'feat-menu' }, 'Features', icon('chevronDown', 16));
  const panel = h('div.feat-menu', { id: 'feat-menu', hidden: true },
    h('ul', FEATURES.map(([id, label, href, note]) => h('li', h('a', { href, 'data-nav': id }, h('b', label), h('span', note))))));
  const li = h('li.nav-drop', btn, panel);
  const set = (open: boolean) => {
    panel.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    li.classList.toggle('open', open);
  };
  // A mouse can open it by hovering; touch and keys use the button. A click just after the hover opened it keeps it
  // open rather than shutting it again.
  const hover = matchMedia('(hover: hover) and (pointer: fine)');
  let t = 0, hoverOpenedAt = -1e9;
  btn.addEventListener('click', () => {
    const open = btn.getAttribute('aria-expanded') === 'true';
    set(!open || performance.now() - hoverOpenedAt < 600);
  });
  li.addEventListener('mouseenter', () => {
    if (!hover.matches) return;
    clearTimeout(t);
    if (btn.getAttribute('aria-expanded') !== 'true') hoverOpenedAt = performance.now();
    set(true);
  });
  li.addEventListener('mouseleave', () => hover.matches && (t = window.setTimeout(() => set(false), 160)));
  panel.addEventListener('click', (e) => (e.target as Element).closest('a') && set(false));
  li.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) { set(false); btn.focus(); }
    if (e.key === 'ArrowDown' && document.activeElement === btn) { e.preventDefault(); set(true); panel.querySelector('a')?.focus(); }
  });
  li.addEventListener('focusout', (e) => !li.contains(e.relatedTarget as Node) && set(false));
  document.addEventListener('click', (e) => !li.contains(e.target as Node) && set(false));
  onNavigate((_, current) => btn.classList.toggle('current', IN_FEATURES.has(current)));
  return li;
}

function shell(): HTMLElement {
  // Log in and Sign up, or the account, kept in step with who's logged in (another tab too).
  const barActs = h('span.nav-account');
  const menuActs = h('div.mmenu-acts');
  const logOut = () => h('button.btn', { type: 'button', on: { click: async () => { await signOut(); toast('Logged out.'); go('/'); } } }, 'Log out');
  // The full game's button is the red one. The strip's words go by who's asking.
  const barBuy = h('span.nav-play', h('a.btn.red.small.nav-buy', { href: '/store' }, 'Get in early'));
  const strip = h('div.strip');
  const paintAccount = () => {
    const me = currentUser();
    strip.replaceChildren(announceBar(), stripClock());
    void amAdmin().then((yes) => {
      if (!yes || currentUser()?.id !== me?.id || barActs.querySelector('.nav-cc')) return;
      barActs.prepend(h('a.btn.small.nav-cc', { href: '/admin', 'data-nav': 'admin', title: 'Admin control centre', 'aria-label': 'Admin control centre' }, icon('grid', 18), h('span.nav-uname', 'Control centre')));
      menuActs.querySelector('a[href="/account"]')?.before(h('a.btn', { href: '/admin' }, 'Control centre'));
    });
    barActs.replaceChildren(...(me
      ? [h('a.btn.small', { href: '/account', 'data-nav': 'account', 'aria-label': `Your account: ${me.username || me.email}` }, icon('user', 18), h('span.nav-uname', me.username || 'Account'))]
      : [h('a.btn.small.nav-login', { href: '/login', 'data-nav': 'login' }, 'Log in'), joinButton('.small.nav-join', 'Sign up')]));
    menuActs.classList.toggle('member', !!me);
    menuActs.replaceChildren(...(me
      ? [buyLink(), h('a.btn', { href: '/account' }, 'Your account'), h('a.btn', { href: '/activate' }, 'Activate licence'), logOut()]
      : [buyLink(), joinButton('', 'Sign up'), h('a.btn', { href: '/login' }, 'Log in')]));
  };
  paintAccount();
  authChanged.on(paintAccount);
  // Back from the game with the browser's Back button: the page comes back as it was left, so say it again.
  addEventListener('pageshow', (e) => e.persisted && paintAccount());
  const links = [
    h('li', h('a', { href: '/', 'data-nav': 'home' }, 'Home')),
    featuresMenu(),
    ...NAV.filter(([id]) => id !== 'home' && !IN_FEATURES.has(id)).map(([id, label, href]) => h('li', h('a', { href, 'data-nav': id }, label))),
  ];
  const burger = h('button.icon-btn.nav-burger', { type: 'button', 'aria-label': 'Open the menu', 'aria-expanded': 'false', 'aria-controls': 'mmenu' }, icon('menu', 28));
  const nav = h('header.nav', h('div.wrap',
    h('a.nav-logo', { href: '/', 'aria-label': 'Hard Graft home' }, logoImg('116px', { alt: 'Hard Graft' })),
    h('nav', { 'aria-label': 'Main' }, h('ul.nav-links', links)),
    h('div.nav-acts', barBuy, barActs),
    burger,
  ), strip);

  const closeB = h('button.icon-btn', { type: 'button', 'aria-label': 'Close the menu' }, icon('close', 28));
  const mmenu = h('div.mmenu', { id: 'mmenu', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Menu', hidden: true },
    h('div.mmenu-art', { style: { backgroundImage: streetBg(2) }, 'aria-hidden': 'true' }),
    h('div.mmenu-top', h('a.nav-logo', { href: '/', 'aria-label': 'Hard Graft home' }, logoImg('116px', { alt: 'Hard Graft' })), closeB),
    h('nav', { 'aria-label': 'Main' },
      h('ol.mm-main', NAV.filter(([id]) => IN_FEATURES.has(id)).map(menuLink)),
      h('ol.mm-more', NAV.filter(([id]) => !IN_FEATURES.has(id)).map(menuLink))),
    menuActs,
  );

  const setMenu = (open: boolean) => {
    if (open) mmenu.hidden = false;
    // Focus moves in once the menu is showing: while it's still visibility: hidden the close button can't take it,
    // and Escape and Tab would go nowhere.
    requestAnimationFrame(() => { mmenu.classList.toggle('open', open); if (open) closeB.focus(); });
    document.body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    if (!open) {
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
  matchMedia('(min-width: 1160px)').addEventListener('change', (m) => m.matches && setMenu(false));

  // Over the home hero the bar is clear; once you scroll it goes solid.
  // Going down the page the red strip slides up behind the bar, so a phone gets the room; back up a little and it's there again.
  let from = scrollY;
  const onScroll = () => {
    const y = Math.max(0, scrollY);
    nav.classList.toggle('solid', y > 40);
    if (y < 160) (nav.classList.remove('tucked'), from = y);
    else if (y > from + 24) (nav.classList.add('tucked'), from = y);
    else if (y < from - 60) (nav.classList.remove('tucked'), from = y);
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  onNavigate((_, current) => {
    document.body.classList.toggle('on-home', current === 'home');
    document.body.classList.toggle('in-sp', current === 'music');
    document.body.classList.toggle('no-sky', current === 'music' || current === 'cartoons' || current === 'admin');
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
    footerClock(),
    h('div.footer-grid',
      h('div',
        logoImg('170px', { class: 'footer-logo', loading: 'lazy' }),
        h('p.muted', 'Coming to PC, PlayStation and Xbox. Made in Britain by Cali Labs. Brack isn’t a real place. You’d recognise it, though.')),
      col('The game', [['The Game', '/game'], ['The Town', '/town'], ['The CaliPhone', '/phone'], ['GraftWiki', '/wiki'], ['Hard Graft Online', '/online'], ['The Original', '/original'], ['Store', '/store'], ['News', '/news']]),
      col('Watch and listen', [['Cartoons', '/cartoons'], ['Spliffify', '/music'], ['Search music', '/music/search'], ['Your Library', '/music/library']]),
      col('Community', [['Sign up', '/signup'], ['Log in', '/login'], ['Activate a licence', '/activate'], ['Forum', '/community'], ['Bug reports', '/community/c/bugs'], ['Suggestions', '/community/c/suggestions'], ['Community rules', '/community/t/welcome']]),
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
  document.body.prepend(skyline());
  app.prepend(shell());
  app.append(siteBand(), footer());
  const playerHost = h('div');
  app.append(playerHost);
  mountPlayer(playerHost);
  void player;

  route('/', 'home', homePage);
  route('/game', 'game', gamePage);
  route('/original', 'original', originalPage);
  route('/online', 'game', onlinePage);
  route('/town', 'town', townPage);
  route('/map', 'town', () => (queueMicrotask(() => go('/town', true)), townPage()));
  route('/phone', 'phone', phonePage);
  route('/wiki', 'wiki', wikiPage);
  route('/wiki/:id', 'wiki', (p) => wikiArticlePage(p.id));
  route('/store', 'store', storePage);
  route('/store/thanks', 'store', thanksPage);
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
  // Accounts. /join was the forum preview's name picker; it lives on under the forum until the forum moves onto
  // real accounts (docs/PLATFORM_PLAN.md, stage 5), and /join itself now means Sign up.
  route('/signup', 'account', signUpPage);
  route('/login', 'account', logInPage);
  route('/forgot', 'account', forgotPage);
  route('/reset', 'account', resetPage);
  route('/account', 'account', accountPage);
  route('/activate', 'account', activatePage);
  route('/join', 'account', () => (queueMicrotask(() => go('/signup', true)), signUpPage()));
  route('/community/join', 'community', joinPage);
  // Administration: linked from nowhere public; the page and every function behind it check for an admin.
  const ADMIN: Record<string, Section> = { traffic: 'traffic', players: 'players', accounts: 'players', licences: 'licences', promos: 'promos', store: 'store', orders: 'store', forum: 'forum', audit: 'audit', team: 'team' };
  route('/admin', 'admin', () => adminPage());
  route('/admin/players/:id', 'admin', (p) => adminPage('players', p.id));
  route('/admin/accounts/:id', 'admin', (p) => adminPage('players', p.id));
  route('/admin/:section', 'admin', (p) => (ADMIN[p.section] ? adminPage(ADMIN[p.section]) : notFoundPage()));
  route('/community', 'community', communityPage);
  route('/community/c/:id', 'community', (p) => categoryPage(p.id));
  route('/community/c/:id/new', 'community', (p) => newThreadPage(p.id));
  route('/community/t/:id', 'community', (p) => threadPage(p.id));
  route('/news', 'news', newsPage);
  route('/news/:slug', 'news', (p) => articlePage(p.slug));
  // An email link brings a session (or an error) in the address; read it, then land on the page that finishes it.
  initAuth();
  if (arrival?.kind === 'recovery' && location.pathname !== '/reset') history.replaceState(null, '', '/reset');
  else if (arrival?.kind === 'verified' && location.pathname !== '/account') history.replaceState(null, '', '/account');
  countTraffic();
  void authReady.then(rememberPlayed);
  authChanged.on(rememberPlayed);
  inviteVisitors();
  startRouter(view, notFoundPage);
}

boot();
