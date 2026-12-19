/** Spliffify's shared pieces: track rows, the menu on a track, and the persistent player. */
import { fmtTime, h, icon, toast } from '../lib/dom.js';
import { artistIdOf, slug, thumb } from './catalogue.js';
import { player } from './player.js';
import type { TrackData } from './types.js';
import { askText } from '../pages/shared.js';

// ------------------------------------------------------------------------------------------------ track rows
export interface RowOpts {
  n?: number;
  playlistId?: string;
  hideArtist?: boolean;
  /** The collection this list belongs to (player.context), so playing from it marks its page as playing. */
  context?: string;
  /** Show the Released column. */
  showDate?: boolean;
  /** Leave out the column header row (shelves, search). */
  noHead?: boolean;
}

const fmtShort = (iso: string | null) => iso ? new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

export function trackList(list: TrackData[], source: string, opts: Omit<RowOpts, 'n'> = {}): HTMLElement {
  const wrap = h('div.tracklist', { class: opts.showDate ? 'with-date' : '' });
  if (!opts.noHead) {
    wrap.append(h('div.track-head', { 'aria-hidden': 'true' },
      h('span.track-n', '#'), h('span', 'Title'), h('span.col-genre', 'Genre'), opts.showDate ? h('span.col-date', 'Released') : null,
      h('span'), h('span.track-dur', icon('clock', 16)), h('span')));
  }
  const ol = h('ol.tracks', { 'aria-label': source });
  list.forEach((t, i) => ol.appendChild(trackRow(t, list, source, { ...opts, n: i + 1 })));
  wrap.append(ol);
  return wrap;
}

/** One listener for every track row on the page, so lists need no listeners (or cleanup) of their own. */
player.changed.on(() => document.querySelectorAll<HTMLElement>('.track').forEach((li) => markRow(li)));

function markRow(li: HTMLElement): void {
  const id = li.dataset.id!;
  const on = player.current?.id === id;
  li.classList.toggle('is-current', on);
  li.classList.toggle('is-playing', on && player.playing);
  const heart = li.querySelector<HTMLButtonElement>('.fav');
  if (heart) {
    const fav = player.isFavourite(id);
    heart.replaceChildren(icon(fav ? 'heartFull' : 'heart', 18));
    heart.setAttribute('aria-pressed', String(fav));
    heart.setAttribute('aria-label', `${fav ? 'Remove' : 'Save'} ${li.dataset.title} ${fav ? 'from' : 'to'} Liked Songs`);
  }
  const play = li.querySelector<HTMLButtonElement>('.row-play');
  if (play) {
    play.replaceChildren(icon(on && player.playing ? 'pause' : 'play', 16));
    play.setAttribute('aria-label', `${on && player.playing ? 'Pause' : 'Play'} ${li.dataset.title}`);
  }
}

/** The little bars that show which song is playing. */
export const eq = () => h('span.eq', { 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i'));

export function trackRow(t: TrackData, list: TrackData[], source: string, o: RowOpts = {}): HTMLElement {
  const li = h('li.track', { 'data-id': t.id, 'data-title': t.title, class: t.playable ? '' : 'is-unavailable' });
  const play = () => {
    if (!t.playable) return toast('This song isn\u2019t out yet.');
    if (player.current?.id === t.id) player.toggle();
    else player.playList(list, t.id, source, o.context ?? '');
  };
  li.append(
    h('span.track-n',
      h('span.num', String(o.n ?? '')),
      eq(),
      t.playable
        ? h('button.row-play', { type: 'button', 'aria-label': `Play ${t.title}`, on: { click: play } }, icon('play', 16))
        : h('span.row-play.is-off', { title: 'Not out yet' }, icon('lock', 14))),
    h('img.track-art', { src: thumb(t), alt: '', loading: 'lazy', decoding: 'async', width: 40, height: 40 }),
    h('div.track-main',
      h('span.track-title', t.title),
      h('span.track-sub',
        t.explicit ? h('span.badge-e', { title: 'Explicit', 'aria-label': 'Explicit' }, 'E') : null,
        o.hideArtist ? h('span', t.genre) : h('a', { href: `/music/artist/${artistIdOf(t)}` }, t.artist),
        t.playable ? null : h('em.soon', ' Not out yet'))),
    h('span.col-genre', h('a', { href: `/music/genre/${slug(t.genre)}` }, t.genre)),
    o.showDate ? h('span.col-date', fmtShort(t.released)) : '',
    h('button.fav.icon-btn', { type: 'button', 'aria-pressed': 'false', on: { click: () => toast(player.toggleFavourite(t.id) ? 'Added to Liked Songs' : 'Removed from Liked Songs') } }, icon('heart', 18)),
    h('span.track-dur', t.duration ? fmtTime(t.duration) : '--:--'),
    h('button.icon-btn.more', { type: 'button', 'aria-label': `More options for ${t.title}`, 'aria-haspopup': 'menu', on: { click: (e: MouseEvent) => openTrackMenu(t, e.currentTarget as HTMLElement, o.playlistId) } }, icon('more', 18)),
  );
  // A tap anywhere on the row that isn't a control plays it (the whole row is the target on a phone).
  li.addEventListener('click', (e) => {
    if ((e.target as Element).closest('button, a')) return;
    play();
  });
  li.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    openTrackMenu(t, li.querySelector('.more') as HTMLElement, o.playlistId, e);
  });
  markRow(li);
  return li;
}

// ------------------------------------------------------------------------------------------------ track menu
let openMenu: HTMLElement | null = null;

function closeMenu(): void {
  openMenu?.remove();
  openMenu = null;
}

type Item = [string, () => void] | null;

export function showMenu(label: string, items: Item[], anchor: HTMLElement, at?: MouseEvent): void {
  closeMenu();
  const menu = h('div.menu', { role: 'menu', 'aria-label': label },
    items.map((it) => it ? h('button', { type: 'button', role: 'menuitem', on: { click: () => (closeMenu(), it[1]()) } }, it[0]) : h('hr')));
  document.body.appendChild(menu);
  const r = at ? { right: at.clientX + menu.offsetWidth, bottom: at.clientY, top: at.clientY } : anchor.getBoundingClientRect();
  const w = menu.offsetWidth;
  const hgt = menu.offsetHeight;
  menu.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.right - w))}px`;
  menu.style.top = `${r.bottom + hgt + 8 > innerHeight ? Math.max(8, r.top - hgt - 4) : r.bottom + 4}px`;
  openMenu = menu;
  (menu.querySelector('button') as HTMLButtonElement)?.focus();
  menu.addEventListener('keydown', (e) => {
    const btns = [...menu.querySelectorAll('button')];
    const i = btns.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'ArrowDown') (btns[(i + 1) % btns.length] as HTMLElement).focus();
    else if (e.key === 'ArrowUp') (btns[(i - 1 + btns.length) % btns.length] as HTMLElement).focus();
    else if (e.key === 'Escape' || e.key === 'Tab') {
      closeMenu();
      anchor.focus();
    } else return;
    e.preventDefault();
  });
  setTimeout(() => document.addEventListener('click', function off(e) {
    if (!menu.contains(e.target as Node)) {
      closeMenu();
      document.removeEventListener('click', off);
    }
  }), 0);
}

const goTo = (path: string) => {
  history.pushState(null, '', path);
  dispatchEvent(new PopStateEvent('popstate'));
};

export async function copyLink(path: string): Promise<void> {
  const url = new URL(path, location.origin).href;
  try {
    await navigator.clipboard.writeText(url);
    toast('Link copied');
  } catch {
    toast(url);
  }
}

export function openTrackMenu(t: TrackData, anchor: HTMLElement, playlistId?: string, at?: MouseEvent): void {
  const own = playlistId ? player.playlists.find((p) => p.id === playlistId) : undefined;
  const fav = player.isFavourite(t.id);
  const items: Item[] = [];
  if (t.playable) {
    items.push(['Play next', () => (player.playNext(t), toast(`${t.title} plays next`))]);
    items.push(['Add to queue', () => (player.addToQueue(t), toast('Added to queue'))]);
  }
  items.push([fav ? 'Remove from Liked Songs' : 'Save to Liked Songs', () => toast(player.toggleFavourite(t.id) ? 'Added to Liked Songs' : 'Removed from Liked Songs')]);
  items.push(null);
  for (const p of player.playlists) if (!p.ids.includes(t.id)) items.push([`Add to ${p.title}`, () => (player.addToPlaylist(p.id, t.id), toast(`Added to ${p.title}`))]);
  items.push(['Add to a new playlist', async () => {
    const name = await askText('New playlist', 'Name', 'My playlist', 'Create');
    if (name == null) return;
    toast(`Added to ${player.createPlaylist(name, t.id).title}`);
  }]);
  if (own) {
    const i = own.ids.indexOf(t.id);
    items.push(null);
    if (i > 0) items.push(['Move up', () => player.moveInPlaylist(own.id, t.id, -1)]);
    if (i < own.ids.length - 1) items.push(['Move down', () => player.moveInPlaylist(own.id, t.id, 1)]);
    items.push(['Remove from this playlist', () => (player.removeFromPlaylist(own.id, t.id), toast(`Removed from ${own.title}`))]);
  }
  items.push(null);
  items.push(['Go to artist', () => goTo(`/music/artist/${artistIdOf(t)}`)]);
  items.push(['Share', () => copyLink(`/music/artist/${artistIdOf(t)}`)]);
  showMenu(`Options for ${t.title}`, items, anchor, at);
}

// ------------------------------------------------------------------------------------------------ the player
/** The mini-player bar that sits on every page, and the full-screen player it opens. */
/** Spliffify's mark: a rolled one, lit, in a green disc. */
export function spliffMark(size = 32): SVGElement {
  const wrap = document.createElement('span');
  wrap.innerHTML = `<svg class="sp-mark" width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="16" fill="#43d13a"/><path d="M7.5 22.5l11.2-11.2 2 2L9.5 24.5z" fill="#101010"/><path d="M18.7 11.3l2 2 1.6-1.6-2-2z" fill="#F1EDE8"/><circle cx="22" cy="10" r="1.6" fill="#D60912"/><path d="M23.2 7.6c1.4-1 .2-2.2 1.4-3.4" stroke="#101010" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>`;
  return wrap.firstElementChild as SVGElement;
}

/** Opens the full player (or its queue) from anywhere: set once the player is mounted. */
export let openPlayer: (queue: boolean) => void = () => {};

export function mountPlayer(host: HTMLElement): void {
  const progress = h('div.pb-progress', h('span'));
  const seek = h('input.pb-seek', { type: 'range', min: '0', max: '1000', value: '0', step: '1', 'aria-label': 'Seek' }) as HTMLInputElement;
  const cover = h('img.pb-art', { alt: '', width: 52, height: 52 }) as HTMLImageElement;
  const title = h('span.pb-title');
  const artist = h('span.pb-artist');
  const time = h('span.pb-time');
  const btn = (name: string, label: string, fn: () => void, cls = '') =>
    h(`button.icon-btn${cls}`, { type: 'button', 'aria-label': label, on: { click: fn } }, icon(name));
  const prevB = btn('prev', 'Previous track', () => player.prev());
  const playB = btn('play', 'Play', () => player.toggle(), '.pb-play');
  const nextB = btn('next', 'Next track', () => player.next());
  const shuffleB = btn('shuffle', 'Shuffle', () => player.toggleShuffle(), '.pb-mode');
  const repeatB = btn('repeat', 'Repeat', () => player.cycleRepeat(), '.pb-mode');
  const favB = btn('heart', 'Favourite', () => {
    const t = player.current;
    if (t) toast(player.toggleFavourite(t.id) ? 'Added to Favourites' : 'Removed from Favourites');
  }, '.pb-fav');
  const muteB = btn('volume', 'Mute', () => player.toggleMute());
  const vol = h('input.pb-vol', { type: 'range', min: '0', max: '100', 'aria-label': 'Volume' }) as HTMLInputElement;
  vol.addEventListener('input', () => player.setVolume(Number(vol.value) / 100));
  const queueB = btn('queue', 'Queue', () => openFull(true));
  const expandB = btn('expand', 'Open the full player', () => openFull(false));

  const bar = h('section.playerbar', { 'aria-label': 'Spliffify player' },
    progress,
    h('div.pb-inner',
      h('button.pb-now', { type: 'button', 'aria-label': 'Open the full player', on: { click: () => openFull(false) } }, cover, h('span.pb-text', title, artist)),
      favB,
      h('div.pb-controls', shuffleB, prevB, playB, nextB, repeatB),
      h('div.pb-seekwrap', seek, time),
      h('div.pb-right', muteB, vol, queueB, expandB),
    ),
  );
  host.appendChild(bar);

  let dragging = false;
  seek.addEventListener('input', () => {
    dragging = true;
    time.textContent = `${fmtTime((Number(seek.value) / 1000) * player.duration)} / ${fmtTime(player.duration)}`;
  });
  seek.addEventListener('change', () => {
    player.seek((Number(seek.value) / 1000) * player.duration);
    dragging = false;
  });

  const full = buildFull();
  host.appendChild(full.el);

  function openFull(queue: boolean): void {
    full.open(queue);
  }
  openPlayer = openFull;

  const tick = () => {
    const d = player.duration;
    const p = d ? player.position / d : 0;
    (progress.firstChild as HTMLElement).style.transform = `scaleX(${p})`;
    if (!dragging) {
      seek.value = String(Math.round(p * 1000));
      time.textContent = `${fmtTime(player.position)} / ${fmtTime(d)}`;
    }
    seek.setAttribute('aria-valuetext', `${fmtTime(player.position)} of ${fmtTime(d)}`);
    full.tick();
  };

  const sync = () => {
    const t = player.current;
    document.body.classList.toggle('has-player', !!t);
    bar.hidden = !t;
    if (!t) return;
    cover.src = thumb(t);
    title.textContent = t.title;
    artist.textContent = player.error || t.artist;
    bar.classList.toggle('is-error', !!player.error);
    bar.classList.toggle('is-loading', player.loading);
    playB.replaceChildren(icon(player.playing ? 'pause' : 'play', 22));
    playB.setAttribute('aria-label', player.playing ? 'Pause' : 'Play');
    shuffleB.setAttribute('aria-pressed', String(player.shuffle));
    repeatB.setAttribute('aria-pressed', String(player.repeat !== 'off'));
    repeatB.setAttribute('aria-label', `Repeat: ${player.repeat === 'one' ? 'this track' : player.repeat === 'all' ? 'the queue' : 'off'}`);
    repeatB.replaceChildren(icon(player.repeat === 'one' ? 'repeatOne' : 'repeat'));
    const fav = player.isFavourite(t.id);
    favB.replaceChildren(icon(fav ? 'heartFull' : 'heart'));
    favB.setAttribute('aria-pressed', String(fav));
    muteB.replaceChildren(icon(player.muted ? 'mute' : 'volume'));
    muteB.setAttribute('aria-label', player.muted ? 'Unmute' : 'Mute');
    vol.value = String(Math.round((player.muted ? 0 : player.volume) * 100));
    full.sync();
    tick();
  };
  player.changed.on(sync);
  player.ticked.on(tick);
  sync();

  // Space plays and pauses when nothing else wants it.
  document.addEventListener('keydown', (e) => {
    const tag = (e.target as HTMLElement).tagName;
    if (e.key !== ' ' || ['INPUT', 'TEXTAREA', 'BUTTON', 'SELECT', 'A'].includes(tag) || (e.target as HTMLElement).isContentEditable) return;
    if (!player.current) return;
    e.preventDefault();
    player.toggle();
  });
}

function buildFull() {
  const art = h('img.fp-art', { alt: '' }) as HTMLImageElement;
  const bg = h('div.fp-bg', { 'aria-hidden': 'true' });
  const title = h('h2.fp-title', { id: 'fp-title' });
  const artist = h('a.fp-artist', { href: '/music' });
  const source = h('p.fp-source');
  const seek = h('input.fp-seek', { type: 'range', min: '0', max: '1000', value: '0', 'aria-label': 'Seek' }) as HTMLInputElement;
  const tNow = h('span');
  const tEnd = h('span');
  const btn = (name: string, label: string, fn: () => void, cls = '') =>
    h(`button.icon-btn${cls}`, { type: 'button', 'aria-label': label, on: { click: fn } }, icon(name, 26));
  const shuffleB = btn('shuffle', 'Shuffle', () => player.toggleShuffle(), '.pb-mode');
  const prevB = btn('prev', 'Previous track', () => player.prev());
  const playB = btn('play', 'Play', () => player.toggle(), '.fp-play');
  const nextB = btn('next', 'Next track', () => player.next());
  const repeatB = btn('repeat', 'Repeat', () => player.cycleRepeat(), '.pb-mode');
  const favB = btn('heart', 'Favourite', () => {
    const t = player.current;
    if (t) player.toggleFavourite(t.id);
  }, '.pb-fav');
  const vol = h('input.fp-vol', { type: 'range', min: '0', max: '100', 'aria-label': 'Volume' }) as HTMLInputElement;
  vol.addEventListener('input', () => player.setVolume(Number(vol.value) / 100));
  const queueList = h('ol.fp-queue');
  const queueHead = h('div.fp-qhead', h('h3', 'Up next'), h('button.textbtn', { type: 'button', on: { click: () => player.clearUpcoming() } }, 'Clear'));
  const queuePane = h('section.fp-qpane', { 'aria-label': 'Queue' }, queueHead, queueList);
  const queueToggle = h('button.textbtn.fp-qtoggle', { type: 'button', 'aria-expanded': 'false' }, 'Queue');
  const closeB = h('button.icon-btn.fp-close', { type: 'button', 'aria-label': 'Close the full player' }, icon('collapse', 26));

  const el = h('div.fullplayer', { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'fp-title', hidden: true },
    bg,
    h('div.fp-top', closeB, h('span.fp-station', spliffMark(22), 'Spliffify'), queueToggle),
    h('div.fp-body',
      h('div.fp-main',
        h('div.fp-artwrap', art),
        h('div.fp-meta', h('div', title, artist), favB),
        source,
        h('div.fp-seekwrap', seek, h('div.fp-times', tNow, tEnd)),
        h('div.fp-controls', shuffleB, prevB, playB, nextB, repeatB),
        h('label.fp-volrow', icon('volume', 18), h('span.sr', 'Volume'), vol),
      ),
      queuePane,
    ),
  );

  let lastFocus: Element | null = null;
  let dragging = false;
  seek.addEventListener('input', () => {
    dragging = true;
    tNow.textContent = fmtTime((Number(seek.value) / 1000) * player.duration);
  });
  seek.addEventListener('change', () => {
    player.seek((Number(seek.value) / 1000) * player.duration);
    dragging = false;
  });

  const setQueue = (on: boolean) => {
    el.classList.toggle('show-queue', on);
    queueToggle.setAttribute('aria-expanded', String(on));
  };
  queueToggle.addEventListener('click', () => setQueue(!el.classList.contains('show-queue')));

  const close = () => {
    el.classList.remove('open');
    document.body.classList.remove('fp-open');
    setTimeout(() => (el.hidden = true), 220);
    (lastFocus as HTMLElement | null)?.focus?.();
  };
  closeB.addEventListener('click', close);
  artist.addEventListener('click', close);
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') {
      const f = [...el.querySelectorAll<HTMLElement>('button, a, input')].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) (e.preventDefault(), f[f.length - 1].focus());
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) (e.preventDefault(), f[0].focus());
    }
  });

  function renderQueue(): void {
    const up = player.upNext;
    queueList.replaceChildren(
      ...(up.length
        ? up.map((t, i) =>
            h('li.fp-qitem',
              h('button.fp-qplay', { type: 'button', on: { click: () => player.jumpTo(i) }, 'aria-label': `Play ${t.title} now` },
                h('img', { src: thumb(t), alt: '', width: 40, height: 40, loading: 'lazy' }),
                h('span', h('b', t.title), h('small', t.artist))),
              h('button.icon-btn', { type: 'button', 'aria-label': `Move ${t.title} up`, disabled: i === 0, on: { click: () => player.moveUpcoming(i, -1) } }, icon('collapse', 16)),
              h('button.icon-btn.flip', { type: 'button', 'aria-label': `Move ${t.title} down`, disabled: i === up.length - 1, on: { click: () => player.moveUpcoming(i, 1) } }, icon('collapse', 16)),
              h('button.icon-btn', { type: 'button', 'aria-label': `Remove ${t.title} from the queue`, on: { click: () => player.removeUpcoming(i) } }, icon('close', 16)),
            ))
        : [h('li.fp-qempty', player.repeat === 'all' ? 'The queue starts again after this track.' : 'Nothing after this track. Add songs from any list with the ⋯ menu.')]),
    );
  }

  return {
    el,
    open(queue: boolean) {
      if (!player.current) return;
      lastFocus = document.activeElement;
      el.hidden = false;
      setQueue(queue);
      requestAnimationFrame(() => {
        el.classList.add('open');
        document.body.classList.add('fp-open');
        closeB.focus();
      });
    },
    sync() {
      const t = player.current;
      if (!t) return;
      if (art.getAttribute('src') !== t.art) {
        art.src = t.art;
        bg.style.backgroundImage = `url("${t.art}")`;
      }
      title.textContent = t.title;
      artist.textContent = t.artist;
      artist.setAttribute('href', `/music/artist/${artistIdOf(t)}`);
      source.textContent = player.error || (player.source ? `Playing from ${player.source}` : '');
      playB.replaceChildren(icon(player.playing ? 'pause' : 'play', 34));
      playB.setAttribute('aria-label', player.playing ? 'Pause' : 'Play');
      shuffleB.setAttribute('aria-pressed', String(player.shuffle));
      repeatB.setAttribute('aria-pressed', String(player.repeat !== 'off'));
      repeatB.replaceChildren(icon(player.repeat === 'one' ? 'repeatOne' : 'repeat', 26));
      repeatB.setAttribute('aria-label', `Repeat: ${player.repeat === 'one' ? 'this track' : player.repeat === 'all' ? 'the queue' : 'off'}`);
      const fav = player.isFavourite(t.id);
      favB.replaceChildren(icon(fav ? 'heartFull' : 'heart', 26));
      favB.setAttribute('aria-pressed', String(fav));
      vol.value = String(Math.round((player.muted ? 0 : player.volume) * 100));
      renderQueue();
    },
    tick() {
      if (el.hidden) return;
      const d = player.duration;
      if (!dragging) {
        seek.value = String(d ? Math.round((player.position / d) * 1000) : 0);
        tNow.textContent = fmtTime(player.position);
      }
      tEnd.textContent = fmtTime(d);
      seek.setAttribute('aria-valuetext', `${fmtTime(player.position)} of ${fmtTime(d)}`);
    },
  };
}
