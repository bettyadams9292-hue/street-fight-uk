/**
 * Spliffify: Hard Graft's own music app, laid out the way people already know from Spotify. A library down the
 * left, the page in the middle, what's playing down the right; on a phone, Home, Search and Your Library along
 * the bottom with the player above them. Playback is the site-wide player (radio/player.ts), so music carries
 * on across the whole site. Liked Songs, follows and your playlists are kept in this browser until accounts
 * exist (docs/WEBSITE.md, Music).
 */
import { fmtDate, h, icon, toast } from '../lib/dom.js';
import { go, type Page } from '../lib/router.js';
import * as cat from '../radio/catalogue.js';
import { player, type UserPlaylist } from '../radio/player.js';
import { tintOf } from '../radio/tint.js';
import type { TrackData } from '../radio/types.js';
import { copyLink, openPlayer, showMenu, spliffLogo, trackList } from '../radio/ui.js';
import { askText, confirmBox } from './shared.js';

const FALLBACK_ART = '/art/radio/calilabs_fm.webp';
const small = (art: string) => art.replace('/art/radio/', '/img/covers/');
const img = (src: string, o: Record<string, unknown> = {}) => h('img', { src, alt: '', loading: 'lazy', decoding: 'async', ...o });
const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const mins = (list: TrackData[]) => {
  const m = cat.totalMinutes(list);
  return m >= 60 ? `${Math.floor(m / 60)} hr ${m % 60} min` : `about ${m} min`;
};

// --------------------------------------------------------------------------------------- collections
/** Anything with a page and a play button: a playlist, an artist, a genre, a drop, Liked Songs. */
interface Coll {
  kind: 'Playlist' | 'Artist' | 'Genre' | 'Release' | 'Your playlist';
  id: string;
  title: string;
  about: string;
  owner: string;
  tracks: TrackData[];
  /** A cover path, or a special art key. */
  art: string | 'liked' | 'recent';
  href: string;
  ctx: string;
  round?: boolean;
}

/** Playlists the site makes from the catalogue itself, alongside the ones in releases.json. */
const VIRTUAL = [
  { id: 'calilabs-fm', title: 'CaliLabs FM', about: 'Every song on the radio station inside the game.', list: () => cat.tracks.filter((t) => t.station) },
  { id: 'everything', title: 'Everything', about: 'The whole catalogue, newest first.', list: () => [...cat.tracks].sort((a, b) => (b.released ?? '').localeCompare(a.released ?? '')) },
];

function featured(): Coll[] {
  const fromData = cat.playlists().map<Coll>((p) => ({ kind: 'Playlist', id: p.id, title: p.title, about: p.about, owner: 'Hard Graft', tracks: p.tracks, art: mosaicKey(p.tracks), href: `/music/playlist/${p.id}`, ctx: `playlist:${p.id}` }));
  const made = VIRTUAL.map<Coll>((v) => {
    const tracks = v.list();
    return { kind: 'Playlist', id: v.id, title: v.title, about: v.about, owner: 'Hard Graft', tracks, art: v.id === 'calilabs-fm' ? FALLBACK_ART : mosaicKey(tracks), href: `/music/playlist/${v.id}`, ctx: `playlist:${v.id}` };
  });
  return [made[0], ...fromData, made[1]];
}

function ownColl(p: UserPlaylist): Coll {
  const tracks = p.ids.map(cat.track).filter((t): t is TrackData => !!t);
  return { kind: 'Your playlist', id: p.id, title: p.title, about: p.about ?? '', owner: 'You', tracks, art: mosaicKey(tracks), href: `/music/playlist/${p.id}`, ctx: `playlist:${p.id}` };
}

function artistColl(a: ReturnType<typeof cat.artists>[number]): Coll {
  return { kind: 'Artist', id: a.id, title: a.name, about: a.bio, owner: a.name, tracks: a.tracks, art: a.tracks[0]?.art ?? FALLBACK_ART, href: `/music/artist/${a.id}`, ctx: `artist:${a.id}`, round: true };
}

function likedColl(): Coll {
  const tracks = player.favourites.map(cat.track).filter((t): t is TrackData => !!t);
  return { kind: 'Playlist', id: 'liked', title: 'Liked Songs', about: 'Songs you\u2019ve liked, kept in this browser.', owner: 'You', tracks, art: 'liked', href: '/music/liked', ctx: 'liked' };
}

function recentColl(): Coll {
  const tracks = player.recent.map(cat.track).filter((t): t is TrackData => !!t);
  return { kind: 'Playlist', id: 'recent', title: 'Recently played', about: 'The last 30 songs you played here.', owner: 'You', tracks, art: 'recent', href: '/music/recent', ctx: 'recent' };
}

function dropColl(d: { date: string; tracks: TrackData[] }): Coll {
  return { kind: 'Release', id: d.date, title: `${fmtDate(d.date)} drop`, about: `${plural(d.tracks.length, 'new song')} on ${fmtDate(d.date)}.`, owner: [...new Set(d.tracks.map((t) => t.artist))].join(', '), tracks: d.tracks, art: mosaicKey(d.tracks), href: `/music/drop/${d.date}`, ctx: `drop:${d.date}` };
}

function genreColl(g: string): Coll {
  const tracks = cat.tracks.filter((t) => t.genre === g);
  return { kind: 'Genre', id: cat.slug(g), title: g, about: `Every ${g} song on Spliffify.`, owner: 'Hard Graft', tracks, art: tracks[0]?.art ?? FALLBACK_ART, href: `/music/genre/${cat.slug(g)}`, ctx: `genre:${cat.slug(g)}` };
}

/** Up to four different covers joined by "|", drawn as a 2×2 mosaic; one cover when there aren't four. */
function mosaicKey(list: TrackData[]): string {
  const covers = [...new Set(list.map((t) => t.art))];
  return covers.length >= 4 ? covers.slice(0, 4).join('|') : covers[0] ?? FALLBACK_ART;
}

function art(c: Pick<Coll, 'art' | 'round'>, cls = ''): HTMLElement {
  if (c.art === 'liked') return h(`div.sp-art.liked${cls}`, icon('heartFull', 28));
  if (c.art === 'recent') return h(`div.sp-art.recent${cls}`, icon('clock', 28));
  const covers = c.art.split('|');
  if (covers.length === 4) return h(`div.sp-art.mosaic${cls}`, covers.map((a) => img(small(a))));
  return h(`div.sp-art${c.round ? '.round' : ''}${cls}`, img(covers[0]));
}

/** First art a header can take its colour from. */
const tintSource = (c: Coll) => c.art === 'liked' ? null : c.art === 'recent' ? null : small(c.art.split('|')[0]);

// -------------------------------------------------------------------------------------- play state
const isOn = (ctx: string) => !!ctx && player.context === ctx && !!player.current;

function playColl(c: Coll, startId: string | null = null): void {
  if (!c.tracks.some((t) => t.playable)) return toast('Nothing to play here yet.');
  if (!startId && isOn(c.ctx)) return player.toggle();
  player.playList(c.tracks, startId, c.title, c.ctx);
}

function playBtn(c: Coll, cls = ''): HTMLElement {
  return h(`button.sp-play${cls}`, { type: 'button', 'data-ctx': c.ctx, 'data-title': c.title, 'aria-label': `Play ${c.title}`, on: { click: (e: Event) => (e.preventDefault(), e.stopPropagation(), playColl(c)) } }, icon('play', 22));
}

/** Every play button and library row on the page follows the player. */
function markPlaying(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-ctx]').forEach((el) => {
    const on = isOn(el.dataset.ctx!);
    const playing = on && player.playing;
    el.classList.toggle('is-on', on);
    el.classList.toggle('is-playing', playing);
    if (el.matches('button.sp-play')) {
      el.replaceChildren(icon(playing ? 'pause' : 'play', el.classList.contains('big') ? 28 : 22));
      el.setAttribute('aria-label', `${playing ? 'Pause' : 'Play'} ${el.dataset.title}`);
    }
  });
}
player.changed.on(() => markPlaying());

// ------------------------------------------------------------------------------------------ pieces
function card(c: Coll, sub?: string): HTMLElement {
  return h('div.sp-card', { 'data-ctx': c.ctx },
    h('a', { href: c.href }, h('div.sp-card-art', art(c), playBtn(c)), h('b', c.title), h('span', sub ?? (c.kind === 'Artist' ? 'Artist' : c.about || c.owner))));
}

function trackCard(t: TrackData, list: TrackData[], source: string, ctx: string): HTMLElement {
  const c: Coll = { kind: 'Playlist', id: t.id, title: t.title, about: '', owner: t.artist, tracks: list, art: t.art, href: `/music/artist/${cat.artistIdOf(t)}`, ctx };
  const btn = h('button.sp-play', { type: 'button', 'aria-label': `Play ${t.title}`, on: { click: (e: Event) => {
    e.preventDefault();
    if (player.current?.id === t.id) player.toggle();
    else player.playList(list, t.id, source, ctx);
  } } }, icon('play', 22));
  const el = h('div.sp-card.track-card', { 'data-id': t.id },
    h('a', { href: c.href }, h('div.sp-card-art', art(c), btn), h('b', t.title), h('span', t.explicit ? h('span.badge-e', 'E') : null, t.artist)));
  const sync = () => {
    const playing = player.current?.id === t.id && player.playing;
    el.classList.toggle('is-playing', playing);
    btn.replaceChildren(icon(playing ? 'pause' : 'play', 22));
    btn.setAttribute('aria-label', `${playing ? 'Pause' : 'Play'} ${t.title}`);
  };
  sync();
  offs.push(player.changed.on(sync));
  return el;
}

function shelf(title: string, href: string | null, items: HTMLElement[], about?: string): HTMLElement | null {
  if (!items.length) return null;
  return h('section.sp-shelf',
    h('header', h('div', href ? h('h2', h('a', { href }, title)) : h('h2', title), about ? h('p', about) : null), href ? h('a.sp-more', { href }, 'Show all') : null),
    h('div.sp-row', items));
}

function emptyState(title: string, text: string, href?: string, label?: string): HTMLElement {
  return h('div.sp-empty', h('h2', title), h('p', text), href ? h('a.sp-pill.light', { href }, label) : null);
}

async function newPlaylist(firstId?: string): Promise<void> {
  const name = await askText('Create playlist', 'Name', `My playlist #${player.playlists.length + 1}`, 'Create');
  if (name == null) return;
  const p = player.createPlaylist(name, firstId);
  toast(`Created ${p.title}`);
  go(`/music/playlist/${p.id}`);
}

function editPlaylist(p: UserPlaylist): void {
  const title = h('input', { id: 'ep-title', value: p.title, maxlength: '60', required: true }) as HTMLInputElement;
  const about = h('textarea', { id: 'ep-about', maxlength: '300', placeholder: 'Add an optional description', style: { minHeight: '100px' } }) as HTMLTextAreaElement;
  about.value = p.about ?? '';
  const dlg = h('dialog.dialog', { 'aria-labelledby': 'ep-t' }) as HTMLDialogElement;
  dlg.append(h('form', { method: 'dialog', on: { submit: (e: Event) => {
    if (!title.value.trim()) return void e.preventDefault();
    player.renamePlaylist(p.id, title.value, about.value);
    toast('Saved');
  } } },
    h('h2', { id: 'ep-t' }, 'Edit details'),
    h('div.field', h('label', { for: 'ep-title' }, 'Name'), title),
    h('div.field', h('label', { for: 'ep-about' }, 'Description'), about),
    h('div.acts', h('button.btn.small', { type: 'button', on: { click: () => dlg.close() } }, 'Cancel'), h('button.btn.red.small', { type: 'submit' }, 'Save'))));
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
  title.select();
}

// ------------------------------------------------------------------------------------------- shell
type Tab = 'home' | 'search' | 'library' | '';
let offs: (() => void)[] = [];
let libFilter: 'all' | 'playlists' | 'artists' = 'all';

function libraryItems(): { c: Coll; sub: string }[] {
  const items: { c: Coll; sub: string }[] = [];
  const liked = likedColl();
  if (libFilter !== 'artists') {
    items.push({ c: liked, sub: `Playlist \u00b7 ${plural(liked.tracks.length, 'song')}` });
    if (player.recent.length) items.push({ c: recentColl(), sub: `Playlist \u00b7 You` });
    player.playlists.forEach((p) => items.push({ c: ownColl(p), sub: 'Playlist \u00b7 You' }));
  }
  if (libFilter !== 'playlists') {
    cat.artists().filter((a) => player.isFollowing(a.id)).forEach((a) => items.push({ c: artistColl(a), sub: 'Artist' }));
  }
  if (libFilter !== 'artists') featured().forEach((c) => items.push({ c, sub: 'Playlist \u00b7 Hard Graft' }));
  return items;
}

function libraryList(): { el: HTMLElement; render: () => void } {
  const ul = h('ul.sp-lib');
  const render = () => {
    ul.replaceChildren(...libraryItems().map(({ c, sub }) =>
      h('li', { 'data-ctx': c.ctx },
        h('a', { href: c.href, 'aria-current': location.pathname === c.href ? 'page' : null },
          art(c, '.sm'),
          h('span.sp-lib-text', h('b', c.title), h('small', sub)),
          h('span.sp-lib-on', { 'aria-hidden': 'true' }, icon('volume', 16))))));
    markPlaying(ul);
  };
  render();
  offs.push(player.changed.on(render));
  return { el: ul, render };
}

function filterChips(onChange: () => void): HTMLElement {
  const wrap = h('div.sp-chips', { role: 'group', 'aria-label': 'Show' });
  const draw = () => wrap.replaceChildren(...(['all', 'playlists', 'artists'] as const).map((f) =>
    h('button.sp-chip', { type: 'button', 'aria-pressed': String(libFilter === f), on: { click: () => {
      libFilter = libFilter === f || f === 'all' ? 'all' : f;
      draw();
      onChange();
    } } }, f === 'all' ? 'All' : f === 'playlists' ? 'Playlists' : 'Artists')));
  draw();
  return wrap;
}

function sidebar(tab: Tab): HTMLElement {
  const lib = libraryList();
  const list = h('div.sp-lib-wrap', lib.el);
  const draw = lib.render;
  return h('aside.sp-side', { 'aria-label': 'Spliffify' },
    h('nav.sp-box.sp-mainnav', { 'aria-label': 'Spliffify' },
      h('a.sp-brand', { href: '/music', 'aria-label': 'Spliffify home' }, spliffLogo(168, '')),
      h('a', { href: '/music', 'aria-current': tab === 'home' ? 'page' : null }, icon(tab === 'home' ? 'homeFull' : 'home', 24), 'Home'),
      h('a', { href: '/music/search', 'aria-current': tab === 'search' ? 'page' : null }, icon('search', 24), 'Search')),
    h('section.sp-box.sp-libbox', { 'aria-labelledby': 'sp-lib-h' },
      h('header',
        h('a', { href: '/music/library', id: 'sp-lib-h', 'aria-current': tab === 'library' ? 'page' : null }, icon('library', 24), 'Your Library'),
        h('button.icon-btn.sp-round', { type: 'button', 'aria-label': 'Create playlist', title: 'Create playlist', on: { click: () => newPlaylist() } }, icon('plus', 20))),
      filterChips(draw),
      list));
}

function nowPanel(): HTMLElement {
  const el = h('aside.sp-now', { 'aria-label': 'Now playing' });
  const render = () => {
    const t = player.current;
    document.body.classList.toggle('sp-has-now', !!t);
    if (!t) return el.replaceChildren();
    const a = cat.artist(cat.artistIdOf(t));
    const next = player.upNext[0];
    const fav = player.isFavourite(t.id);
    el.replaceChildren(
      h('header', h('b', player.source || 'Now playing'), h('button.icon-btn', { type: 'button', 'aria-label': 'Open the full player', on: { click: () => openPlayer(false) } }, icon('expand', 18))),
      h('button.sp-now-art', { type: 'button', 'aria-label': 'Open the full player', on: { click: () => openPlayer(false) } }, img(t.art)),
      h('div.sp-now-title',
        h('div', h('h2', t.title), h('a', { href: `/music/artist/${cat.artistIdOf(t)}` }, t.artist)),
        h('button.icon-btn.fav', { type: 'button', 'aria-pressed': String(fav), 'aria-label': fav ? 'Remove from Liked Songs' : 'Save to Liked Songs', on: { click: () => toast(player.toggleFavourite(t.id) ? 'Added to Liked Songs' : 'Removed from Liked Songs') } }, icon(fav ? 'heartFull' : 'heart', 22))),
      a ? h('section.sp-now-card.artist',
        h('div.sp-now-cover', { style: { backgroundImage: `url("${t.art}")` } }, h('span', 'About the artist')),
        h('div', h('h3', a.name), h('p', a.bio || `${plural(a.tracks.length, 'song')} on Spliffify.`),
          h('button.sp-pill', { type: 'button', 'aria-pressed': String(player.isFollowing(a.id)), on: { click: () => toast(player.toggleFollow(a.id) ? `Following ${a.name}` : `Unfollowed ${a.name}`) } }, player.isFollowing(a.id) ? 'Following' : 'Follow'))) : '',
      h('section.sp-now-card',
        h('header', h('h3', 'Next in queue'), h('button.textbtn', { type: 'button', on: { click: () => openPlayer(true) } }, 'Open queue')),
        next
          ? h('button.sp-next', { type: 'button', on: { click: () => player.next() }, 'aria-label': `Play ${next.title} now` }, img(small(next.art), { width: 48, height: 48 }), h('span', h('b', next.title), h('small', next.artist)))
          : h('p.muted', player.repeat === 'all' ? 'The queue starts again after this.' : 'Nothing queued after this song.')),
    );
  };
  render();
  offs.push(player.changed.on(render));
  return el;
}

function tabs(tab: Tab): HTMLElement {
  const t = (href: string, id: Tab, ic: string, label: string) =>
    h('a', { href, 'aria-current': tab === id ? 'page' : null }, icon(tab === id && ic === 'home' ? 'homeFull' : ic, 24), h('span', label));
  return h('nav.sp-tabs', { 'aria-label': 'Spliffify' }, t('/music', 'home', 'home', 'Home'), t('/music/search', 'search', 'search', 'Search'), t('/music/library', 'library', 'library', 'Your Library'));
}

function shell(tab: Tab, main: HTMLElement, title: string, description = 'Spliffify: every original song from Hard Graft, free to stream. Grime and UK rap by Leeko, DECCA and friends.'): Page {
  const mine = offs;
  const el = h('div.sp', sidebar(tab), h('div.sp-main', main), nowPanel(), tabs(tab));
  markPlaying(el);
  offs = [];
  return {
    el,
    meta: { title: title === 'Spliffify' ? 'Spliffify | Hard Graft' : `${title} | Spliffify`, description, image: '/art/radio/calilabs_fm.webp' },
    dispose: () => mine.forEach((f) => f()),
  };
}

// ---------------------------------------------------------------------------------------- views
export function musicPage(view: string, id?: string): Page {
  offs = [];
  if (view === 'home') return shell('home', homeView(), 'Spliffify');
  if (view === 'search') return shell('search', searchView(), 'Search');
  if (view === 'library') return shell('library', libraryView(), 'Your Library');
  const c = resolve(view, id ?? '');
  if (!c) return shell('', h('div.sp-pad', emptyState('Couldn\u2019t find that', 'It may have been a playlist kept in another browser.', '/music', 'Back to Spliffify')), 'Not found');
  return shell('', collectionView(c), c.title, c.about || undefined);
}

function resolve(view: string, id: string): Coll | null {
  if (view === 'liked') return likedColl();
  if (view === 'recent') return recentColl();
  if (view === 'playlist') {
    const own = player.playlists.find((p) => p.id === id);
    return own ? ownColl(own) : featured().find((c) => c.id === id) ?? null;
  }
  if (view === 'artist') {
    const a = cat.artist(id);
    return a ? artistColl(a) : null;
  }
  if (view === 'genre') {
    const g = cat.genres().find((x) => cat.slug(x) === id);
    return g ? genreColl(g) : null;
  }
  if (view === 'drop') {
    const d = cat.drops().find((x) => x.date === id);
    return d ? dropColl(d) : null;
  }
  return null;
}

function greeting(): string {
  const hr = new Date().getHours();
  return hr < 5 ? 'Still up?' : hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
}

function homeView(): HTMLElement {
  const drops = cat.drops();
  const latest = drops[0];
  const quick: Coll[] = [likedColl(), ...player.playlists.slice(0, 2).map(ownColl), ...featured().slice(0, 4), ...(latest ? [dropColl(latest)] : []), artistColl(cat.artists()[0])].slice(0, 8);
  const recent = player.recent.map(cat.track).filter((t): t is TrackData => !!t).slice(0, 12);
  const artists = cat.artists();
  const main = h('div.sp-page.sp-home',
    h('div.sp-wash', { 'aria-hidden': 'true' }),
    h('div.sp-pad',
      h('a.sp-mobile-brand', { href: '/music' }, spliffLogo(150)),
      h('h1.sp-greet', greeting()),
      h('ul.sp-quick', quick.map((c) => h('li', { 'data-ctx': c.ctx }, h('a', { href: c.href }, art(c, '.sm'), h('b', c.title), playBtn(c, '.sm'))))),
      shelf('Jump back in', '/music/recent', recent.map((t) => trackCard(t, recent, 'Recently played', 'recent'))),
      latest ? shelf(`Out now: the ${fmtDate(latest.date)} drop`, `/music/drop/${latest.date}`, latest.tracks.map((t) => trackCard(t, latest.tracks, `${fmtDate(latest.date)} drop`, `drop:${latest.date}`)), plural(latest.tracks.length, 'new song')) : null,
      shelf('Made by Hard Graft', null, featured().map((c) => card(c))),
      shelf('Artists', null, artists.map((a) => card(artistColl(a), 'Artist'))),
      shelf('Every drop', null, drops.map((d) => card(dropColl(d), `${fmtDate(d.date)} \u00b7 ${plural(d.tracks.length, 'song')}`))),
      shelf('On CaliLabs FM in the game', '/music/playlist/calilabs-fm', cat.tracks.filter((t) => t.station).slice(0, 12).map((t, _i, list) => trackCard(t, list, 'CaliLabs FM', 'playlist:calilabs-fm')), 'The station you hear on your CaliPods in Hard Graft.'),
    ));
  const wash = main.querySelector<HTMLElement>('.sp-wash')!;
  // The top of Home takes the colour of whatever you point at, as Spotify's does.
  main.querySelectorAll<HTMLElement>('.sp-quick li').forEach((li, i) => li.addEventListener('pointerenter', () => {
    const src = tintSource(quick[i]);
    if (src) tintOf(src).then((c) => wash.style.setProperty('--tint', c));
    else wash.style.setProperty('--tint', 'rgb(80, 56, 160)');
  }));
  tintOf(small(latest?.tracks[0].art ?? FALLBACK_ART)).then((c) => wash.style.setProperty('--tint', c));
  return main;
}

const BROWSE_COLOURS = ['#8c1932', '#1e3264', '#477d95', '#e8115b', '#148a08', '#503750', '#ba5d07', '#283ea0', '#af2896', '#0d73ec', '#7358ff', '#a56752'];

function searchView(): HTMLElement {
  const q0 = new URLSearchParams(location.search).get('q') ?? '';
  const input = h('input', { type: 'search', value: q0, placeholder: 'What do you want to play?', 'aria-label': 'Search Spliffify', autocomplete: 'off', enterkeyhint: 'search' }) as HTMLInputElement;
  const clear = h('button.icon-btn', { type: 'button', 'aria-label': 'Clear search', hidden: !q0, on: { click: () => (input.value = '', update(), input.focus()) } }, icon('close', 18));
  const results = h('div.sp-results');
  let t = 0;
  const update = () => {
    const q = input.value.trim();
    clear.hidden = !q;
    history.replaceState(null, '', q ? `/music/search?q=${encodeURIComponent(q)}` : '/music/search');
    results.replaceChildren(q ? searchResults(q) : browseAll());
    markPlaying(results);
  };
  input.addEventListener('input', () => (clearTimeout(t), (t = setTimeout(update, 160))));
  input.addEventListener('keydown', (e) => e.key === 'Escape' && (input.value = '', update()));
  const main = h('div.sp-page', h('div.sp-pad',
    h('h1.sr', 'Search'),
    h('label.sp-search', icon('search', 22), input, clear),
    results));
  update();
  requestAnimationFrame(() => matchMedia('(hover: hover)').matches && input.focus());
  return main;
}

function browseAll(): HTMLElement {
  const tiles: [string, string][] = [
    ...cat.genres().map<[string, string]>((g) => [g, `/music/genre/${cat.slug(g)}`]),
    ['New drop', `/music/drop/${cat.drops()[0]?.date ?? ''}`], ['CaliLabs FM', '/music/playlist/calilabs-fm'], ['Made by Hard Graft', '/music/playlist/the-game'],
    ['Clean listening', '/music/playlist/clean'], ['Estate stories', '/music/playlist/estate-stories'], ['Everything', '/music/playlist/everything'],
  ];
  const cover = (label: string) => {
    const g = cat.tracks.find((t) => t.genre === label) ?? cat.tracks[label.length % cat.tracks.length];
    return g ? small(g.art) : null;
  };
  return h('section', h('h2.sp-h2', 'Browse all'),
    h('ul.sp-browse', tiles.map(([label, href], i) => h('li', h('a', { href, style: { background: BROWSE_COLOURS[i % BROWSE_COLOURS.length] } }, h('b', label), cover(label) ? img(cover(label)!) : null)))));
}

function searchResults(q: string): HTMLElement {
  const n = q.toLowerCase();
  const songs = cat.search(q);
  const artists = cat.artists().filter((a) => a.name.toLowerCase().includes(n));
  const lists = [...player.playlists.map(ownColl), ...featured()].filter((c) => c.title.toLowerCase().includes(n) || c.about.toLowerCase().includes(n));
  const genres = cat.genres().filter((g) => g.toLowerCase().includes(n));
  if (!songs.length && !artists.length && !lists.length && !genres.length) {
    return emptyState(`No results found for \u201c${q}\u201d`, 'Check the spelling, or try an artist like Leeko or DECCA, or a genre like grime.');
  }
  const top: Coll | null = artists[0] ? artistColl(artists[0]) : lists[0] ?? null;
  const topSong = songs[0];
  const topEl = top
    ? h('a.sp-top', { href: top.href, 'data-ctx': top.ctx }, art(top), h('b', top.title), h('span.sp-tag', top.kind === 'Your playlist' ? 'Playlist' : top.kind), playBtn(top))
    : topSong
      ? h('div.sp-top', { 'data-id': topSong.id }, art({ art: topSong.art }), h('b', topSong.title), h('span', h('span.sp-tag', 'Song'), ' ', topSong.artist),
          h('button.sp-play', { type: 'button', 'aria-label': `Play ${topSong.title}`, on: { click: () => player.playList(songs, topSong.id, `Search: ${q}`, `search:${q}`) } }, icon('play', 22)))
      : null;
  return h('div',
    h('div.sp-topgrid',
      topEl ? h('section', h('h2.sp-h2', 'Top result'), topEl) : null,
      songs.length ? h('section', h('h2.sp-h2', 'Songs'), trackList(songs.slice(0, 4), `Search: ${q}`, { noHead: true, context: `search:${q}` })) : null),
    shelf('Artists', null, artists.map((a) => card(artistColl(a), 'Artist'))),
    shelf('Playlists', null, lists.map((c) => card(c, `By ${c.owner}`))),
    shelf('Genres', null, genres.map((g) => card(genreColl(g), 'Genre'))),
    songs.length > 4 ? h('section.sp-shelf', h('header', h('h2', `All songs (${songs.length})`)), trackList(songs, `Search: ${q}`, { context: `search:${q}` })) : null,
  );
}

function libraryView(): HTMLElement {
  const grid = h('div.sp-libgrid');
  const draw = () => {
    grid.replaceChildren(...libraryItems().map(({ c, sub }) => card(c, sub)));
    markPlaying(grid);
  };
  draw();
  offs.push(player.changed.on(draw));
  return h('div.sp-page', h('div.sp-pad',
    h('div.sp-libhead', h('h1', 'Your Library'), h('button.sp-pill.light', { type: 'button', on: { click: () => newPlaylist() } }, icon('plus', 18), 'Create playlist')),
    filterChips(draw),
    grid,
    h('p.sp-small', 'Your library lives in this browser. When Hard Graft accounts go live, it\u2019ll follow you to every device.')));
}

function collectionView(c0: Coll): HTMLElement {
  const main = h('div.sp-page.sp-coll');
  const ownId = c0.kind === 'Your playlist' ? c0.id : null;
  const live = ownId || c0.ctx === 'liked' || c0.ctx === 'recent';
  const draw = () => {
    const y = scrollY;
    const c = live ? resolve(c0.ctx === 'liked' ? 'liked' : c0.ctx === 'recent' ? 'recent' : 'playlist', c0.id) : c0;
    if (!c) return go('/music/library', true);
    main.replaceChildren(...collectionBody(c));
    markPlaying(main);
    if (live) scrollTo({ top: y });
  };
  draw();
  if (live) offs.push(player.changed.on(() => {
    // Rebuild only when the list itself changed, not on every tick of play and pause.
    const key = JSON.stringify([player.favourites, player.recent, player.playlists]);
    if (key !== (main.dataset.key ?? '')) (main.dataset.key = key, draw());
  }));
  main.dataset.key = JSON.stringify([player.favourites, player.recent, player.playlists]);
  return main;
}

function collectionBody(c: Coll): Node[] {
  const own = c.kind === 'Your playlist' ? player.playlists.find((p) => p.id === c.id) : undefined;
  const artist = c.kind === 'Artist' ? cat.artist(c.id) : undefined;
  const head = h('header.sp-head', { class: c.round ? 'is-artist' : '' },
    art(c, '.xl'),
    h('div',
      h('span.sp-kind', c.kind === 'Your playlist' ? 'Playlist' : c.kind),
      h('h1', { class: c.title.length > 22 ? 'long' : '' }, c.title),
      c.about && c.kind !== 'Artist' ? h('p.sp-about', c.about) : null,
      h('p.sp-meta', c.kind === 'Artist' ? null : h('b', c.owner), c.kind === 'Artist' ? null : ' \u00b7 ', plural(c.tracks.length, 'song'), c.tracks.length ? `, ${mins(c.tracks)}` : '')));
  const src = tintSource(c);
  const tintTarget = h('div.sp-tint', { 'aria-hidden': 'true' });
  if (src) tintOf(src).then((v) => tintTarget.style.setProperty('--tint', v));
  else tintTarget.style.setProperty('--tint', c.art === 'liked' ? 'rgb(80, 56, 160)' : 'rgb(40, 90, 70)');

  const shuffleB = h('button.icon-btn.sp-shuffle', { type: 'button', 'aria-pressed': String(player.shuffle), 'aria-label': 'Shuffle', on: { click: () => {
    player.toggleShuffle();
    shuffleB.setAttribute('aria-pressed', String(player.shuffle));
    toast(player.shuffle ? 'Shuffle on' : 'Shuffle off');
  } } }, icon('shuffle', 28));
  const more = h('button.icon-btn', { type: 'button', 'aria-label': `More options for ${c.title}`, 'aria-haspopup': 'menu', on: { click: (e: MouseEvent) => {
    const items: ([string, () => void] | null)[] = [
      ['Add to queue', () => (c.tracks.filter((t) => t.playable).forEach((t) => player.addToQueue(t)), toast(`Added ${plural(c.tracks.length, 'song')} to the queue`))],
    ];
    if (own) items.push(null, ['Edit details', () => editPlaylist(own)], ['Delete', async () => {
      if (!(await confirmBox(`Delete ${own.title}?`, 'This will delete it from Your Library. The songs stay on Spliffify.', 'Delete'))) return;
      player.deletePlaylist(own.id);
      toast('Removed from Your Library');
      go('/music/library');
    }]);
    items.push(null, ['Copy link', () => copyLink(c.href)]);
    showMenu(`Options for ${c.title}`, items, e.currentTarget as HTMLElement);
  } } }, icon('more', 28));
  const follow = artist ? h('button.sp-pill', { type: 'button', 'aria-pressed': String(player.isFollowing(artist.id)), on: { click: (e: Event) => {
    const on = player.toggleFollow(artist.id);
    (e.currentTarget as HTMLElement).textContent = on ? 'Following' : 'Follow';
    (e.currentTarget as HTMLElement).setAttribute('aria-pressed', String(on));
    toast(on ? `Following ${artist.name}` : `Unfollowed ${artist.name}`);
  } } }, player.isFollowing(artist.id) ? 'Following' : 'Follow') : null;
  const save = !own && !artist && c.ctx !== 'liked' && c.ctx !== 'recent' && c.tracks.length
    ? h('button.icon-btn', { type: 'button', 'aria-label': 'Save these songs to a new playlist', title: 'Save to Your Library', on: { click: async () => {
        const name = await askText('Save as a playlist', 'Name', c.title, 'Save');
        if (name == null) return;
        const p = player.createPlaylist(name);
        c.tracks.forEach((t) => player.addToPlaylist(p.id, t.id));
        toast(`Saved to Your Library as ${p.title}`);
      } } }, icon('plus', 28))
    : null;

  const actions = h('div.sp-actions', c.tracks.length ? playBtn(c, '.big') : null, c.tracks.length ? shuffleB : null, follow, save, more);
  const out: Node[] = [tintTarget, h('div.sp-pad', head), h('div.sp-body', h('div.sp-pad', actions,
    c.tracks.length
      ? artist ? h('section', h('h2.sp-h2', 'Popular'), trackList(c.tracks.slice(0, 5), c.title, { hideArtist: true, context: c.ctx, noHead: true }))
        : trackList(c.tracks, c.title, { playlistId: own?.id, context: c.ctx, showDate: true })
      : own ? emptyState('Let\u2019s find something for your playlist', 'Search below, or add songs from the \u22ef menu on any song.')
        : c.ctx === 'liked' ? emptyState('Songs you like will appear here', 'Save songs by tapping the heart.', '/music/search', 'Find songs')
        : emptyState('Nothing here yet', 'Play something and it\u2019ll show up here.', '/music', 'Go home'),
    artist && c.tracks.length > 5 ? h('section.sp-shelf', h('header', h('h2', 'All songs')), trackList(c.tracks, c.title, { hideArtist: true, context: c.ctx, showDate: true })) : null,
    artist ? shelf('Discography', null, cat.drops().filter((d) => d.tracks.some((t) => cat.artistIdOf(t) === artist.id)).map((d) => card(dropColl(d), `${new Date(d.date).getFullYear()} \u00b7 Release`))) : null,
    artist ? h('section.sp-shelf', h('header', h('h2', 'About')), h('div.sp-aboutcard', { style: { backgroundImage: `url("${c.tracks[0]?.art ?? FALLBACK_ART}")` } },
      h('div', h('b', `${plural(c.tracks.length, 'song')} on Spliffify`), h('p', artist.bio || `${artist.name} makes music for Hard Graft.`)))) : null,
    own ? finder(own) : null,
    c.kind === 'Release' ? h('p.sp-small', `Released ${fmtDate(c.id)}. \u00a9 ${new Date(c.id).getFullYear()} Cali Labs.`) : null,
  ))];
  return out;
}

/** "Let's find something for your playlist": search and add without leaving the page. */
function finder(p: UserPlaylist): HTMLElement {
  const input = h('input', { type: 'search', placeholder: 'Search for songs', 'aria-label': 'Search for songs to add', autocomplete: 'off' }) as HTMLInputElement;
  const list = h('ul.sp-finder-list');
  const draw = () => {
    const q = input.value.trim();
    const found = (q ? cat.search(q) : cat.latest().concat(cat.tracks)).filter((t, i, a) => a.indexOf(t) === i && !p.ids.includes(t.id)).slice(0, q ? 20 : 6);
    list.replaceChildren(...found.map((t) => h('li',
      img(small(t.art), { width: 40, height: 40 }),
      h('span', h('b', t.title), h('small', t.artist)),
      h('button.sp-pill', { type: 'button', on: { click: () => (player.addToPlaylist(p.id, t.id), toast(`Added to ${p.title}`)) } }, 'Add'))));
    if (!found.length) list.append(h('li.muted', q ? `Nothing else matches \u201c${q}\u201d.` : 'Every song is already in this playlist.'));
  };
  let t = 0;
  input.addEventListener('input', () => (clearTimeout(t), (t = setTimeout(draw, 150))));
  draw();
  return h('section.sp-finder', h('h2.sp-h2', p.ids.length ? 'Recommended' : 'Let\u2019s find something for your playlist'),
    h('label.sp-search.slim', icon('search', 20), input), list);
}
