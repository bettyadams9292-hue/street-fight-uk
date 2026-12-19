/** Hard Graft Radio: browse, search and play the catalogue. Playback is the site-wide player (radio/player.ts). */
import { fmtDate, h, icon, toast } from '../lib/dom.js';
import { go, type Page } from '../lib/router.js';
import * as cat from '../radio/catalogue.js';
import { player } from '../radio/player.js';
import type { TrackData } from '../radio/types.js';
import { trackList } from '../radio/ui.js';
import { askText, confirmBox } from './shared.js';

const img = (src: string, alt: string, o: Record<string, unknown> = {}) => h('img', { src, alt, loading: 'lazy', decoding: 'async', ...o });


interface Section {
  id: string;
  label: string;
  list: () => TrackData[];
  about: string;
}

const SECTIONS: Section[] = [
  { id: 'latest', label: 'Latest Releases', list: () => cat.latest(), about: 'The newest drop.' },
  { id: 'originals', label: 'Hard Graft Originals', list: () => cat.tracks.filter((t) => t.artist === 'Leeko'), about: 'Every track by Leeko, the game\u2019s creator.' },
  { id: 'underground', label: 'Underground UK', list: () => cat.tracks.filter((t) => t.genre === 'UK rap' || t.genre === 'Grime'), about: 'UK rap and grime from the estate up.' },
  { id: 'calilabs', label: 'Cali Labs', list: () => cat.tracks.filter((t) => t.station), about: 'The songs on CaliLabs FM, the station inside the game.' },
  { id: 'all', label: 'All Tracks', list: () => cat.tracks, about: 'The whole catalogue.' },
];

const YOURS = [
  ['favourites', 'Favourites'],
  ['recent', 'Recently played'],
  ['yours', 'Your playlists'],
] as const;

export function radioPage(view: string, id?: string): Page {
  const main = h('div.radio-main');
  const search = h('input', { type: 'search', placeholder: 'Search songs, artists, genres', 'aria-label': 'Search Hard Graft Radio', autocomplete: 'off' }) as HTMLInputElement;
  const q = new URLSearchParams(location.search).get('q') ?? '';
  search.value = view === 'search' ? q : '';
  let t = 0;
  search.addEventListener('input', () => {
    clearTimeout(t);
    t = setTimeout(() => {
      const v = search.value.trim();
      if (!v) return;
      if (location.pathname === '/radio/browse/search') {
        history.replaceState(null, '', `/radio/browse/search?q=${encodeURIComponent(v)}`);
        renderSearch(main, v);
      } else go(`/radio/browse/search?q=${encodeURIComponent(v)}`);
    }, 220);
  });

  const navLink = (href: string, label: string, count?: number) =>
    h('li', h('a', { href, 'aria-current': location.pathname === href ? 'page' : null }, label, count != null ? h('span.muted', String(count)) : null));
  const chip = (href: string, label: string) => h('a.chip', { href, 'aria-current': location.pathname === href ? 'page' : null }, label);

  const side = h('aside.radio-side',
    h('label.radio-search', icon('search', 20), search),
    h('nav', { 'aria-label': 'Radio' },
      h('h2', 'Browse'),
      h('ul', navLink('/radio', 'Home'), SECTIONS.map((s) => navLink(`/radio/browse/${s.id}`, s.label)), navLink('/radio/browse/artists', 'Artist Collections'), navLink('/radio/browse/playlists', 'Featured Playlists'), navLink('/radio/browse/genres', 'Genres')),
      h('h2', 'Your library'),
      h('ul', YOURS.map(([s, label]) => navLink(`/radio/browse/${s}`, label))),
    ),
  );
  const mobileNav = h('nav.mobile-radio-nav', { 'aria-label': 'Radio sections' },
    chip('/radio', 'Home'), SECTIONS.map((s) => chip(`/radio/browse/${s.id}`, s.label)), chip('/radio/browse/artists', 'Artists'), chip('/radio/browse/playlists', 'Playlists'),
    chip('/radio/browse/genres', 'Genres'), YOURS.map(([s, label]) => chip(`/radio/browse/${s}`, label)));

  let title = 'Hard Graft Radio';
  if (view === 'home') renderHome(main);
  else if (view === 'search') {
    renderSearch(main, q);
    title = 'Search';
  } else if (view === 'artist') title = renderArtist(main, id!);
  else if (view === 'playlist') title = renderPlaylist(main, id!);
  else if (view === 'genre') title = renderGenre(main, id!);
  else title = renderSection(main, view);

  const offs: (() => void)[] = [];
  // Library views follow the player's state as it changes.
  if (['favourites', 'recent', 'yours'].includes(view) || (view === 'playlist' && id?.startsWith('p'))) {
    offs.push(player.changed.on(() => {
      const y = scrollY;
      main.replaceChildren();
      if (view === 'playlist') renderPlaylist(main, id!);
      else renderSection(main, view);
      scrollTo({ top: y });
    }));
  }

  const el = h('div',
    view === 'home'
      ? h('header.page-head', { style: { paddingBottom: '28px' } },
          h('div.bg', { style: { backgroundImage: 'url("/img/street-2-1024.webp")' }, 'aria-hidden': 'true' }),
          h('div.wrap', h('h1', 'Hard Graft Radio'), h('p.lede', 'Original music from Hard Graft. Free to stream, no ads, no account needed.')))
      : h('div.wrap', { style: { paddingTop: 'calc(var(--nav-h) + 28px)' } },
          h('nav.crumbs', { 'aria-label': 'Breadcrumb', style: { margin: 0 } }, h('a', { href: '/radio' }, 'Hard Graft Radio'), h('span', { 'aria-hidden': 'true' }, '/'), h('span', { 'aria-current': 'page' }, title))),
    h('div.wrap.radio-layout', side, h('div', mobileNav, main)),
  );
  return {
    el,
    meta: { title: title === 'Hard Graft Radio' ? title : `${title} | Hard Graft Radio`, description: 'Stream every original track from Hard Graft: grime and UK rap by Leeko, DECCA and friends.', image: '/art/radio/calilabs_fm.webp' },
    dispose: () => offs.forEach((f) => f()),
  };
}

// ------------------------------------------------------------------------------------------- views
function block(title: string, href: string | null, body: Node, level: 'h1' | 'h2' = 'h2'): HTMLElement {
  return h('section.radio-block', h('header', h(level, title), href ? h('a.textbtn', { href }, 'See all') : null), body);
}

function renderHome(main: HTMLElement): void {
  const latestDrop = cat.drops()[0];
  main.append(
    h('div.station-strip', img('/art/radio/calilabs_fm.webp', '', { width: 64, height: 64 }),
      h('div', h('b', 'The same music as the game\u2019s own station'), h('p', 'Everything on CaliLabs FM in Hard Graft, plus the title theme and the streets\u2019 song.')),
      h('button.btn.red.small', { type: 'button', style: { marginLeft: 'auto' }, on: { click: () => player.playList(cat.playable(), null, 'All tracks') } }, icon('shuffle', 18), 'Play all')),
    block(latestDrop ? `Latest releases, ${fmtDate(latestDrop.date)}` : 'Latest releases', '/radio/browse/latest', trackList(cat.latest().slice(0, 6), 'Latest releases'), 'h2'),
    block('Featured playlists', '/radio/browse/playlists', playlistTiles(cat.playlists())),
    block('Hard Graft Originals', '/radio/browse/originals', trackList(SECTIONS[1].list().slice(0, 5), 'Hard Graft Originals')),
    block('Artist collections', '/radio/browse/artists', artistTiles()),
    block('Genres', '/radio/browse/genres', genreChips()),
    block('Release drops', null, dropTiles()),
  );
}

function renderSection(main: HTMLElement, id: string): string {
  const s = SECTIONS.find((x) => x.id === id);
  if (s) {
    const list = s.list();
    main.append(listHero(s.label, s.about, list, list[0]?.art ?? '/art/radio/calilabs_fm.webp'), trackList(list, s.label));
    return s.label;
  }
  if (id === 'artists') return main.append(block('Artist collections', null, artistTiles(), 'h1')), 'Artists';
  if (id === 'playlists') return main.append(block('Featured playlists', null, playlistTiles(cat.playlists()), 'h1')), 'Playlists';
  if (id === 'genres') return main.append(block('Genres', null, genreChips(), 'h1')), 'Genres';
  if (id === 'favourites') {
    const list = player.favourites.map(cat.track).filter((t): t is TrackData => !!t);
    main.append(listHero('Favourites', 'Saved in this browser.', list, list[0]?.art ?? '/art/radio/calilabs_fm.webp'),
      list.length ? trackList(list, 'Favourites') : empty('No favourites yet. Tap the heart on any track to keep it here.', '/radio/browse/all', 'Browse all tracks'));
    return 'Favourites';
  }
  if (id === 'recent') {
    const list = player.recent.map(cat.track).filter((t): t is TrackData => !!t);
    main.append(listHero('Recently played', 'The last 30 tracks you played in this browser.', list, list[0]?.art ?? '/art/radio/calilabs_fm.webp'),
      list.length ? trackList(list, 'Recently played') : empty('Nothing played yet.', '/radio/browse/latest', 'Start with the latest'));
    return 'Recently played';
  }
  if (id === 'yours') {
    const make = h('button.btn.small', { type: 'button', on: { click: async () => {
      const name = await askText('New playlist', 'Name', 'My playlist', 'Make playlist');
      if (name != null) toast(`Made ${player.createPlaylist(name).title}`);
    } } }, icon('plus', 18), 'New playlist');
    main.append(h('section.radio-block', h('header', h('h1', 'Your playlists'), make),
      player.playlists.length
        ? h('div.tiles', player.playlists.map((p) => tile(`/radio/playlist/${p.id}`, p.title, `${p.ids.length} ${p.ids.length === 1 ? 'track' : 'tracks'}`, p.ids.map(cat.track).filter((t): t is TrackData => !!t))))
        : empty('Make a playlist, then add songs to it from the \u22ef menu on any track. Playlists are kept in this browser.', null, null)));
    return 'Your playlists';
  }
  main.append(empty('That section doesn\u2019t exist.', '/radio', 'Back to the radio'));
  return 'Not found';
}

function renderSearch(main: HTMLElement, q: string): void {
  const results = cat.search(q);
  main.replaceChildren(h('section.radio-block',
    h('header', h('h1', q ? `Results for \u201c${q}\u201d` : 'Search')),
    !q ? empty('Type a song, an artist or a genre.', null, null)
      : results.length ? trackList(results, `Search: ${q}`) : empty(`Nothing matches \u201c${q}\u201d. Try an artist like Leeko or DECCA, or a genre like grime.`, '/radio/browse/all', 'Browse all tracks')));
}

function renderArtist(main: HTMLElement, id: string): string {
  const a = cat.artist(id);
  if (!a) return main.append(empty('No artist by that name.', '/radio/browse/artists', 'See all artists')), 'Not found';
  main.append(listHero(a.name, a.bio || `${a.tracks.length} ${a.tracks.length === 1 ? 'track' : 'tracks'} on Hard Graft Radio.`, a.tracks, a.tracks[0].art, 'Artist'), trackList(a.tracks, a.name, { hideArtist: true }));
  return a.name;
}

function renderPlaylist(main: HTMLElement, id: string): string {
  const own = player.playlists.find((p) => p.id === id);
  if (own) {
    const list = own.ids.map(cat.track).filter((t): t is TrackData => !!t);
    const del = h('button.textbtn', { type: 'button', on: { click: async () => {
      if (!(await confirmBox(`Delete ${own.title}?`, 'The playlist goes for good. The songs stay on the radio.', 'Delete playlist'))) return;
      player.deletePlaylist(own.id);
      toast(`Deleted ${own.title}`);
      go('/radio/browse/yours');
    } } }, 'Delete playlist');
    main.append(listHero(own.title, 'Your playlist, kept in this browser.', list, list[0]?.art ?? '/art/radio/calilabs_fm.webp', 'Playlist', del),
      list.length ? trackList(list, own.title, { playlistId: own.id }) : empty('No songs yet. Add them from the \u22ef menu on any track.', '/radio/browse/all', 'Browse all tracks'));
    return own.title;
  }
  const p = cat.playlists().find((x) => x.id === id);
  if (!p) return main.append(empty('That playlist doesn\u2019t exist.', '/radio/browse/playlists', 'See all playlists')), 'Not found';
  main.append(listHero(p.title, p.about, p.tracks, p.tracks[0]?.art ?? '/art/radio/calilabs_fm.webp', 'Playlist'), trackList(p.tracks, p.title));
  return p.title;
}

function renderGenre(main: HTMLElement, id: string): string {
  const g = cat.genres().find((x) => cat.slug(x) === id);
  if (!g) return main.append(empty('No such genre.', '/radio/browse/genres', 'See all genres')), 'Not found';
  const list = cat.tracks.filter((t) => t.genre === g);
  main.append(listHero(g, `Every ${g.toLowerCase() === 'uk rap' ? 'UK rap' : g.toLowerCase()} track on Hard Graft Radio.`, list, list[0].art, 'Genre'), trackList(list, g));
  return g;
}

// ------------------------------------------------------------------------------------------- pieces
function listHero(title: string, about: string, list: TrackData[], art: string, _kind = '', extra?: Node): HTMLElement {
  const playableList = list.filter((t) => t.playable);
  return h('div.radio-hero',
    img(art, '', { width: 220, height: 220 }),
    h('div',
      h('h1', title),
      h('p.meta', about, list.length ? ` ${list.length} ${list.length === 1 ? 'track' : 'tracks'}, ${cat.totalMinutes(list)} min.` : ''),
      h('div.acts',
        h('button.btn.red', { type: 'button', disabled: !playableList.length, on: { click: () => player.playList(list, null, title) } }, icon('play', 18), 'Play'),
        h('button.btn', { type: 'button', disabled: !playableList.length, on: { click: () => {
          if (!player.shuffle) player.toggleShuffle();
          player.playList(list, null, title);
        } } }, icon('shuffle', 18), 'Shuffle'),
        extra ?? null)));
}

function tile(href: string, title: string, sub: string, list: TrackData[]): HTMLElement {
  const covers = [...new Set(list.map((t) => t.art))].slice(0, 4);
  const art = covers.length >= 4
    ? h('div.tile-art.mosaic', covers.map((c) => img(c.replace('/art/radio/', '/img/covers/'), '')))
    : h('div.tile-art', img(covers[0] ?? '/art/radio/calilabs_fm.webp', ''));
  const play = list.some((t) => t.playable)
    ? h('button.tile-play', { type: 'button', 'aria-label': `Play ${title}`, on: { click: (e: Event) => (e.preventDefault(), player.playList(list, null, title)) } }, icon('play', 22))
    : null;
  return h('div.tile', h('a', { href, style: { textDecoration: 'none' } }, art, h('h3', title), h('p', sub)), play);
}

function playlistTiles(list: ReturnType<typeof cat.playlists>): HTMLElement {
  return h('div.tiles', list.map((p) => tile(`/radio/playlist/${p.id}`, p.title, `${p.tracks.length} tracks`, p.tracks)));
}

function artistTiles(): HTMLElement {
  return h('div.tiles', cat.artists().map((a) => tile(`/radio/artist/${a.id}`, a.name, `${a.tracks.length} ${a.tracks.length === 1 ? 'track' : 'tracks'}`, a.tracks)));
}

function genreChips(): HTMLElement {
  return h('div.chips', cat.genres().map((g) => h('a.chip', { href: `/radio/genre/${cat.slug(g)}` }, `${g} (${cat.tracks.filter((t) => t.genre === g).length})`)));
}

function dropTiles(): HTMLElement {
  return h('div.tiles', cat.drops().map((d) => {
    const label = fmtDate(d.date);
    const wrap = h('div.tile', h('div.tile-art.mosaic', [...new Set(d.tracks.map((t) => t.art))].slice(0, 4).map((c) => img(c.replace('/art/radio/', '/img/covers/'), ''))),
      h('h3', label), h('p', `${d.tracks.length} tracks`),
      h('button.tile-play', { type: 'button', 'aria-label': `Play the ${label} drop`, on: { click: () => player.playList(d.tracks, null, `${label} drop`) } }, icon('play', 22)));
    return wrap;
  }));
}

function empty(text: string, href: string | null, label: string | null): HTMLElement {
  return h('div.empty', h('p', text), href && label ? h('a.btn.small', { href }, label) : null);
}
