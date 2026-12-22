/**
 * Cartoons on DopeTV: Hard Graft's own series, shown the way satellite telly used to: an on-screen programme guide of
 * channels that loop the episodes round the clock, and a telly that plays whatever you tune to, joining the
 * episode where the "broadcast" has got to. Box Sets lists the series to watch from the start. Episodes play
 * from YouTube (data/cartoons.ts holds their links).
 *
 * Remote: ↑ ↓ pick a channel, ← → pick a programme, Enter to watch, number keys to type a channel,
 * R G Y B are the coloured buttons.
 */
import { byNumber, CHANNEL_URL, SERIES_1, SPECIALS, type Episode } from '../data/cartoons.js';
import * as cat from '../radio/catalogue.js';
import { h, icon, reducedMotion } from '../lib/dom.js';
import type { Page } from '../lib/router.js';
import { player } from '../radio/player.js';

interface Channel {
  num: number;
  name: string;
  /** Its DopeTV logo (static/img/brand/dopetv-<logo>-*.webp). */
  logo: number;
  about: string;
  list: Episode[];
  /** Minutes the loop runs behind channel 101's clock. */
  shift: number;
}

function seeded(list: Episode[]): Episode[] {
  // A fixed shuffle, so everyone sees the same schedule.
  const out = [...list];
  let s = 7;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** DopeTV Music plays Spliffify's songs, through the site's music player, with the cover on the telly. */
const SONGS: Episode[] = cat.playable().map((t) => ({
  id: `song:${t.id}`, n: 0, title: t.title, about: t.artist, youtube: null, minutes: Math.max(1, t.duration / 60), out: true, kind: 'song', track: t.id,
}));
const OFF_AIR: Episode = { id: 'off-air', n: 0, title: 'Off air', about: 'Nothing on this channel yet. Back soon.', youtube: null, minutes: 60, out: false, kind: 'offair' };

const CHANNELS: Channel[] = [
  { num: 1, logo: 1, name: 'DopeTV', about: 'Series 1 in order, round the clock.', list: SERIES_1, shift: 0 },
  { num: 2, logo: 2, name: 'DopeTV Cartoons', about: 'Series 1 all over the place, and the specials when they land.', list: seeded(SERIES_1), shift: 0 },
  { num: 3, logo: 3, name: 'DopeTV Music', about: 'Every song on Spliffify, back to back.', list: SONGS, shift: 0 },
  { num: 4, logo: 4, name: 'DopeTV Crime 24/7', about: 'Court cases, abductions and dodgy elections.', list: byNumber(5, 3, 7), shift: 0 },
  { num: 5, logo: 5, name: 'DopeTV Sport', about: 'Off air for now.', list: [], shift: 0 },
  { num: 6, logo: 6, name: 'DopeTV Movie Channel', about: 'Series 1 as one film: the finale first, then the lot.', list: [...SERIES_1].reverse(), shift: 30 },
  { num: 7, logo: 7, name: 'DopeTV Gaming', about: 'The gaming episodes: Di Fish, Di Girlfriend, Di Granny.', list: byNumber(1, 2, 4), shift: 0 },
  { num: 8, logo: 8, name: 'DopeTV Reality', about: 'Tests, airports, holidays and buying Scotland.', list: byNumber(6, 8, 9, 10), shift: 0 },
];
void SPECIALS;

const logoSrc = (n: number, w: 240 | 480 = 240) => `/img/brand/dopetv-${n}-${w}.webp`;

const EPOCH = Date.UTC(2026, 11, 1, 0, 0);
const MIN = 60_000;
/** Minutes the guide shows across: the episodes are Shorts, so a short window keeps their names readable. */
const WINDOW = matchMedia('(max-width: 640px)').matches ? 3 : 5;

interface Slot { ep: Episode; start: number; end: number }

/** What's on a channel between two times. Specials not out yet fill the channel as one "Coming soon" block. */
function schedule(c: Channel, from: number, to: number): Slot[] {
  const live = c.list.filter((e) => e.out);
  if (!live.length) return [{ ep: c.list[0] ?? OFF_AIR, start: from, end: to }];
  const loop = live.reduce((s, e) => s + e.minutes, 0) * MIN;
  const base = EPOCH + c.shift * MIN;
  let t = base + Math.floor((from - base) / loop) * loop;
  const out: Slot[] = [];
  for (let i = 0; t < to; i = (i + 1) % live.length) {
    const end = t + live[i].minutes * MIN;
    if (end > from) out.push({ ep: live[i], start: t, end });
    t = end;
  }
  return out;
}

const onNow = (c: Channel, at = Date.now()): Slot => schedule(c, at, at + 1)[0];

function clock(ms: number): string {
  const d = new Date(ms);
  const hr = d.getHours();
  const m = d.getMinutes();
  return `${hr % 12 || 12}.${String(m).padStart(2, '0')}${hr < 12 ? 'am' : 'pm'}`;
}

const dayLine = (ms: number) => new Date(ms).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

// ---------------------------------------------------------------------------------------------- page
export function cartoonsPage(): Page {
  let view: 'guide' | 'boxsets' = new URLSearchParams(location.search).get('view') === 'boxsets' ? 'boxsets' : 'guide';
  let offset = 0; // the guide's start, in WINDOW-minute steps from now
  let row = 0; // selected channel
  let col = -1; // selected programme in that row (-1: the one on now)
  let tuned: { ch: Channel | null; ep: Episode; from: number } | null = null;
  let typed = '';
  let typedTimer = 0;
  const timers: number[] = [];

  // ---- the telly
  const screen = h('div.tv-screen');
  const osd = h('div.tv-osd', { 'aria-live': 'polite' });
  const caption = h('div.tv-caption');
  const tv = h('figure.tv', { 'aria-label': 'Television' },
    h('div.tv-case',
      h('div.tv-bezel', screen, osd, h('div.tv-glass', { 'aria-hidden': 'true' })),
      h('div.tv-panel', { 'aria-hidden': 'true' }, h('span.tv-brand', 'DOPETV'), h('span.tv-knobs', h('i'), h('i')), h('span.tv-led'))),
    h('div.tv-feet', { 'aria-hidden': 'true' }, h('i'), h('i')),
    h('figcaption', caption));
  const noise = staticNoise();
  screen.append(noise.el);

  function showOsd(text: string): void {
    osd.textContent = text;
    osd.classList.add('on');
    clearTimeout(Number(osd.dataset.t));
    osd.dataset.t = String(setTimeout(() => osd.classList.remove('on'), 3200));
  }

  function tune(ch: Channel | null, ep: Episode, from = 0): void {
    tuned = { ch, ep, from };
    showOsd(ch ? `${ch.num}  ${ch.name.replace('DopeTV ', '').toUpperCase()}` : 'BOX SETS');
    if (ep.kind === 'song' && ep.track) {
      const t = cat.track(ep.track)!;
      noise.stop();
      screen.replaceChildren(h('div.tv-song', { style: { backgroundImage: `url("${t.art}")` } },
        h('img', { src: t.art, alt: '' }),
        h('div', h('b', t.title), h('span', t.artist), h('small', 'Playing on DopeTV Music \u00b7 from Spliffify'))));
      // Join the song where the broadcast has got to; the music player carries on if you leave the page.
      player.playList(SONGS.map((s) => cat.track(s.track!)!), t.id, 'DopeTV Music', 'dopetv:music');
      const at = from / 1000;
      if (at > 2) player.audio.addEventListener('loadedmetadata', () => player.seek(at), { once: true });
      renderCaption();
      if (view === 'guide') renderGuide();
      return;
    }
    if (player.playing) player.toggle(); // the music stops while the telly's on
    if (!ep.out || !ep.youtube) {
      screen.replaceChildren(noise.el, h('div.tv-card', h('b', ep.title), h('span', ep.kind === 'offair' ? 'Off air' : ep.out ? 'Link coming soon' : 'Coming soon')));
      noise.start();
    } else {
      noise.stop();
      const start = Math.max(0, Math.floor(from / 1000));
      screen.replaceChildren(h('iframe.short', {
        src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(ep.youtube)}?autoplay=1&start=${start}&rel=0&modestbranding=1&playsinline=1`,
        title: `${ep.title}, Hard Graft cartoon`, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: true, loading: 'lazy',
      }));
    }
    renderCaption();
    if (view === 'guide') renderGuide();
    if (matchMedia('(max-width: 900px)').matches) tv.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  }

  function renderCaption(): void {
    if (!tuned) {
      caption.replaceChildren(h('b', 'Pick a channel'), h('span', 'Tap a channel or a programme in the guide to watch.'));
      return;
    }
    const { ch, ep } = tuned;
    const next = ch ? schedule(ch, Date.now(), Date.now() + 60 * MIN)[1] : null;
    caption.replaceChildren(
      h('span.cap-now', h('i', 'NOW'), h('b', ep.n ? `${ep.n}. ${ep.title}` : ep.title), h('small', ep.kind === 'song' ? `${ep.about}, on Spliffify` : ep.about)),
      next ? h('span.cap-next', h('i', 'NEXT'), `${clock(next.start)} ${next.ep.title}`) : '');
  }

  // ---- the guide
  const clockEl = h('span.g-clock');
  const tick = () => (clockEl.textContent = `${clock(Date.now())} ${dayLine(Date.now())}`);
  tick();
  timers.push(window.setInterval(() => {
    tick();
    if (view === 'guide' && document.visibilityState === 'visible') renderGuide();
    renderCaption();
  }, 20_000));

  const body = h('div.g-body');
  const title = h('h2.g-title');

  function windowStart(): number {
    const now = Date.now();
    return Math.floor(now / (WINDOW * MIN)) * WINDOW * MIN + offset * WINDOW * MIN;
  }

  function renderGuide(): void {
    title.textContent = 'All Channels';
    const t0 = windowStart();
    const t1 = t0 + WINDOW * MIN;
    const now = Date.now();
    const marks = (WINDOW === 3 ? [0, 1, 2] : [0, 2, 4]).map((m) => h('span', { style: { left: `${(m / WINDOW) * 100}%` } }, clock(t0 + m * MIN)));
    const grid = h('div.g-grid', { role: 'grid', 'aria-label': `Programme guide from ${clock(t0)}` },
      h('div.g-head', { role: 'row' }, h('span.g-day', { role: 'columnheader' }, offset === 0 ? 'Today' : dayLine(t0)), h('div.g-times', { role: 'columnheader' }, marks)),
      ...CHANNELS.map((c, r) => {
        const slots = schedule(c, t0, t1);
        const sel = r === row;
        const nowIdx = slots.findIndex((s) => s.start <= now && s.end > now);
        const pick = col < 0 ? Math.max(0, nowIdx) : Math.min(col, slots.length - 1);
        return h('div.g-row', { role: 'row', class: sel ? 'sel' : '', 'aria-selected': String(sel) },
          h('button.g-ch', { type: 'button', role: 'rowheader', class: tuned?.ch === c ? 'tuned' : '', 'aria-label': `${c.num} ${c.name}: watch what's on now`, on: { click: () => {
            row = r;
            col = -1;
            const s = onNow(c);
            tune(c, s.ep, Date.now() - s.start);
          } } }, h('b', String(c.num)), h('img', { src: logoSrc(c.logo), srcset: `${logoSrc(c.logo)} 240w, ${logoSrc(c.logo, 480)} 480w`, sizes: '140px', alt: c.name, loading: 'lazy', decoding: 'async' })),
          h('div.g-progs',
            slots.map((s, i) => {
              const a = Math.max(s.start, t0);
              const b = Math.min(s.end, t1);
              const live = s.start <= now && s.end > now;
              return h('button.g-prog', {
                type: 'button', role: 'gridcell',
                class: [sel && i === pick ? 'sel' : '', live ? 'live' : '', s.end <= now ? 'past' : '', !s.ep.out ? 'soon' : ''].join(' '),
                style: { left: `${((a - t0) / (WINDOW * MIN)) * 100}%`, width: `${((b - a) / (WINDOW * MIN)) * 100}%` },
                title: `${clock(s.start)} ${s.ep.title}`,
                'aria-label': `${c.name}, ${clock(s.start)}: ${s.ep.title}${live ? ', on now' : ''}`,
                on: { click: () => {
                  row = r;
                  col = i;
                  if (!s.ep.out) return tune(c, s.ep);
                  // On now: join where the broadcast is. Otherwise: watch it from the start, on demand.
                  tune(live ? c : null, s.ep, live ? now - s.start : 0);
                } },
              }, s.ep.out || s.ep.kind === 'offair' ? s.ep.title : `${s.ep.title} (coming soon)`);
            }),
            s0(t0, t1, now)),
          h('span.g-more', { 'aria-hidden': 'true' }, slots.some((s) => s.end > t1) ? '\u203a' : ''));
      }));
    const c = CHANNELS[row];
    const slots = schedule(c, t0, t1);
    const nowIdx = slots.findIndex((s) => s.start <= now && s.end > now);
    const s = slots[col < 0 ? Math.max(0, nowIdx) : Math.min(col, slots.length - 1)];
    body.replaceChildren(grid,
      h('div.g-info', h('b', `${c.num}  ${c.name}`), h('span', s ? `${clock(s.start)} to ${clock(s.end)}  ${s.ep.title}${s.ep.about ? `: ${s.ep.about}` : ''}` : c.about)));
  }

  /** The red line where "now" is, when now is in the window. */
  function s0(t0: number, t1: number, now: number): HTMLElement | null {
    if (now < t0 || now >= t1) return null;
    return h('i.g-now', { 'aria-hidden': 'true', style: { left: `${((now - t0) / (WINDOW * MIN)) * 100}%` } });
  }

  function renderBoxSets(): void {
    title.textContent = 'Box Sets';
    const tile = (e: Episode) => h('li', h('button.g-box', { type: 'button', class: e.out ? '' : 'soon', on: { click: () => tune(null, e, 0) }, 'aria-label': `Watch ${e.title}${e.out ? '' : ', coming soon'}` },
      e.youtube ? h('img', { src: `https://i.ytimg.com/vi/${encodeURIComponent(e.youtube)}/hqdefault.jpg`, alt: '', loading: 'lazy' }) : h('span.g-box-art', { 'aria-hidden': 'true' }, e.n ? String(e.n) : e.kind === 'music' ? '\u266b' : '\u25b6'),
      h('span.g-box-text', h('small', e.n ? `Series 1, episode ${e.n}` : e.kind === 'music' ? 'Music video' : 'Trailer'), h('b', e.title), h('span', e.out ? `${e.minutes} min` : 'Coming soon'))));
    body.replaceChildren(
      h('section', h('h2.g-sub', 'Series 1'), h('ol.g-boxes', SERIES_1.map(tile))),
      h('section', h('h2.g-sub', 'Coming up'), h('ol.g-boxes', SPECIALS.map(tile))),
      h('div.g-info', h('b', 'Box Sets'), h('span', 'Every episode, from the start. Pick one to watch it on the telly.')));
  }

  function setView(v: typeof view): void {
    view = v;
    history.replaceState(null, '', v === 'boxsets' ? '/cartoons?view=boxsets' : '/cartoons');
    tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
    if (v === 'guide') renderGuide();
    else renderBoxSets();
  }

  const tab = (v: typeof view, label: string, ic: string) => h('button.g-tab', { type: 'button', 'data-v': v, 'aria-pressed': String(v === view), on: { click: () => setView(v) } }, h('span.g-tab-ic', icon(ic, 26)), label);
  const tabs = h('nav.g-tabs', { 'aria-label': 'Guide' },
    tab('guide', 'TV Guide', 'grid'), tab('boxsets', 'Box Sets', 'list'),
    CHANNEL_URL ? h('a.g-tab', { href: CHANNEL_URL, target: '_blank', rel: 'noopener' }, h('span.g-tab-ic', icon('play', 26)), 'YouTube') : null);

  const key = (cls: string, k: string, label: string, fn: () => void) =>
    h(`button.g-key.${cls}`, { type: 'button', 'aria-keyshortcuts': k, on: { click: fn } }, h('i', { 'aria-hidden': 'true' }), label);
  const keys = h('div.g-keys',
    key('red', 'R', 'Box Sets', () => setView(view === 'boxsets' ? 'guide' : 'boxsets')),
    key('green', 'G', 'Now', () => (offset = 0, col = -1, setView('guide'))),
    key('yellow', 'Y', `+${WINDOW} Mins`, () => (offset = Math.min(offset + 1, 96), col = 0, setView('guide'))),
    key('blue', 'B', `\u2212${WINDOW} Mins`, () => (offset = Math.max(offset - 1, -96), col = 0, setView('guide'))));

  const guide = h('section.g-panel', { 'aria-label': 'Programme guide' },
    h('header.g-top', h('span.g-logo', h('img', { src: logoSrc(1), alt: 'DopeTV' }), h('span', 'guide')), h('div', clockEl, title), tabs),
    body, keys,
    h('p.g-select', 'Press ', h('kbd', 'SELECT'), ' to view'));

  const el = h('div.cartoons',
    h('div.cartoons-sky', { 'aria-hidden': 'true' }),
    h('div.wrap.cartoons-wrap',
      h('div.cartoons-intro', h('h1.h-sec', 'Cartoons'), h('p', 'Our own cartoon series, set in the world of Hard Graft. All ten episodes of Series 1 are out now. Flick through the channels, or start from episode one in Box Sets.')),
      h('div.cartoons-grid', tv, guide)));

  renderCaption();
  setView(view);

  // ---- the remote
  const onKey = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement).closest('input, textarea, select, [contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'r') return void (e.preventDefault(), setView(view === 'boxsets' ? 'guide' : 'boxsets'));
    if (k === 'g') return void (offset = 0, col = -1, setView('guide'));
    if (k === 'y') return void (offset = Math.min(offset + 1, 96), col = 0, setView('guide'));
    if (k === 'b') return void (offset = Math.max(offset - 1, -96), col = 0, setView('guide'));
    if (view !== 'guide') return;
    if (/^[0-9]$/.test(k)) {
      typed = k;
      showOsd(typed);
      clearTimeout(typedTimer);
      typedTimer = window.setTimeout(() => {
        const c = CHANNELS.findIndex((x) => String(x.num) === typed);
        typed = '';
        if (c < 0) return showOsd('NO SIGNAL');
        row = c;
        col = -1;
        const s = onNow(CHANNELS[c]);
        tune(CHANNELS[c], s.ep, Date.now() - s.start);
      }, 350);
      return;
    }
    if (!guide.contains(document.activeElement) && document.activeElement !== document.body) return;
    const slots = schedule(CHANNELS[row], windowStart(), windowStart() + WINDOW * MIN);
    if (e.key === 'ArrowDown') row = Math.min(row + 1, CHANNELS.length - 1);
    else if (e.key === 'ArrowUp') row = Math.max(row - 1, 0);
    else if (e.key === 'ArrowRight') col = Math.min((col < 0 ? 0 : col) + 1, slots.length - 1);
    else if (e.key === 'ArrowLeft') col = Math.max((col < 0 ? 0 : col) - 1, 0);
    else if (e.key === 'Enter') {
      const b = body.querySelector<HTMLButtonElement>('.g-row.sel .g-prog.sel');
      if (b && document.activeElement?.tagName !== 'BUTTON') b.click();
      return;
    } else return;
    e.preventDefault();
    renderGuide();
    body.querySelector<HTMLElement>('.g-row.sel .g-prog.sel')?.focus({ preventScroll: true });
  };
  document.addEventListener('keydown', onKey);

  return {
    el,
    meta: { title: 'Cartoons', description: 'Watch Hard Graft\u2019s own cartoon series. Series 1 is out now: Di Fish, Di Alien, Di Granny and more.' },
    dispose: () => {
      document.removeEventListener('keydown', onKey);
      timers.forEach(clearInterval);
      noise.stop();
    },
  };
}

/** Untuned-telly snow on a small canvas, scaled up. Still in reduced motion. */
function staticNoise() {
  const c = h('canvas.tv-noise', { width: 160, height: 120, 'aria-hidden': 'true' }) as HTMLCanvasElement;
  const g = c.getContext('2d')!;
  const img = g.createImageData(160, 120);
  let raf = 0;
  let last = 0;
  const draw = (t = 0) => {
    if (t - last > 50) {
      last = t;
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = (Math.random() * 255) | 0;
        d[i] = d[i + 1] = d[i + 2] = v;
        d[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
    }
    if (!reducedMotion()) raf = requestAnimationFrame(draw);
  };
  const api = {
    el: c,
    start() {
      cancelAnimationFrame(raf);
      draw();
    },
    stop() {
      cancelAnimationFrame(raf);
    },
  };
  api.start();
  return api;
}
