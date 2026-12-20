/**
 * The Town: the game's own city map (static/data/map.json, made from src/map/worldMap.ts by scripts/make-map.ts),
 * drawn as a dark street plan. Tap a district on the map or in the list and the panel tells you about it: who runs
 * it, its streets, and the places you can walk into.
 */
import { h, icon } from '../lib/dom.js';
import type { Page } from '../lib/router.js';
import { pageHead, playButton } from './shared.js';

type P = [number, number];
interface Place { name: string; district: string; kind: string; street: boolean; at: P; blurb: string; activities: string[] }
interface CityMap {
  w: number; h: number; land: string; river: string; riverW: number; canal: string; minor: string; rail: string; metro: string;
  districts: { name: string; d: string; at: P }[]; parks: { name: string; d: string; at: P }[];
  mains: { name: string; kind: string; d: string }[]; stations: [string, number, number][]; metroStops: [string, number, number][];
  towns: [string, number, number][]; places: Place[];
}

/** Who runs each district (the story's bosses). */
const BOSS: Record<string, string> = {
  'Home Estate': 'The Gaffer', 'High Street': 'The Gaffer', 'City Centre': 'The Ratcatcher', 'Industrial Quarter': 'Sully',
  'Canal Docks': 'Big Lenny', 'Riverside Centre': 'Dean Pryce', 'Neon Mile': 'Simone', 'Hale House': 'Big Dunc', 'Deep Line': 'The Underground King',
};
/** A line for each district of Brack. The rest fall back to their first street's own words. */
const INTRO: Record<string, string> = {
  'Home Estate': 'Where it all starts. Your terrace on Tanner Road, the garages, the playground and the footpath out.',
  'High Street': 'The busiest street in Brack: the bookies, the chippy, Weatherspoons, JD Streets and the barber, all in a row.',
  'Back Alleys': 'The way between the High Street and the canal. Bins, back doors, and people who’d rather not be seen.',
  'Industrial Quarter': 'Yards, works and Sully’s boxing gym, with a fight club in the cellar underneath.',
  'The Subway': 'Underpasses beneath the ring road. A quick way across town, if you don’t mind the company.',
  'City Centre': 'Market Square, the police station and the bank. The middle of everything.',
  Hollins: 'Another estate, with a tattoo studio by the garages and a pawn shop on the corner.',
  'Leisure Park': 'Gyms, a cinema and plenty of space to get into trouble.',
  Kirkgate: 'The football ground and the terraces round it. Loud on match day.',
  'Old Market': 'The covered market and the railway arches. Bargains, if you know where to look.',
  'Canal Docks': 'Wharves, warehouses and a towpath along the water. Big Lenny’s patch.',
  'Trading Estate': 'Hardware, carpets and Arnold Shark’s car lot, where you can buy a motor and do it up.',
  'Abandoned Factory': 'Harrow & Lowe Works, long shut down. Mind your step inside.',
  Kingsway: 'A shopping precinct with a cash machine and a yard behind it.',
  'Riverside Centre': 'The shopping centre by the river, home to H. Sterling the jeweller.',
  'Multi-storey': 'No Chance Parking. Climb to the roof for the best view in town.',
  'Neon Mile': 'Clubs, bars and The Grand Gamble casino, lit up all night.',
  'Deep Line': 'The end of the Metro line, deep underground.',
  'Hale House': 'Big Dunc’s place, behind the gates at the top of town.',
};
const KIND_ICON: Record<string, string> = {
  home: 'house', shop: 'shop', clothes: 'hoodie_plain', pawn: 'pawn_shop', gym: 'boxing_gloves', pub: 'pub', casino: 'casino',
  cars: 'car_saloon', bikes: 'motorbike', police: 'police', property: 'house_semi', street: 'signpost',
};
const KIND_NAME: Record<string, string> = {
  home: 'Home', shop: 'Shop', clothes: 'Clothes', pawn: 'Pawn shop', gym: 'Gym', pub: 'Pub', casino: 'Casino',
  cars: 'Cars', bikes: 'Bikes', police: 'Police', property: 'For sale', street: 'Street',
};

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag: string, attrs: Record<string, string | number> = {}): SVGElement => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
};

export function townPage(): Page {
  const stage = h('div.tm-stage', h('p.tm-loading', 'Loading the map\u2026'));
  const panel = h('aside.tm-panel', { 'aria-live': 'polite' });
  const chips = h('div.tm-chips', { role: 'list', 'aria-label': 'Districts' });
  let disposed = false;
  let cleanup = () => {};

  const el = h('div.town-page',
    pageHead('The Town', 'Brack, district by district. Tap any part of the map to see who runs it, what’s there and what you can get up to.', 3),
    h('section.sec.tm-sec', { 'aria-label': 'Map of Brack' }, h('div.wrap',
      h('div.tm-layout', h('div.tm-mapcol', stage, chips), panel),
      h('p.tm-foot', 'This is the same map as the one on your phone in the game. Districts open up as you beat the people who run them.'),
      h('div.controls-row', { style: { marginTop: '24px' } }, playButton(), h('a.btn', { href: '/wiki' }, 'Read GraftWiki')),
    )),
  );

  void fetch('/data/brack-map.json').then((r) => r.json() as Promise<CityMap>).then((m) => { if (!disposed) build(m); }).catch(() => {
    stage.replaceChildren(h('p.tm-loading', 'The map didn’t load. Refresh the page to try again.'));
  });

  function build(m: CityMap): void {
    const full = { x: 0, y: 0, w: m.w, h: m.h };
    let view = { ...full };
    const root = svg('svg', { class: 'tm-svg', role: 'img', 'aria-label': 'Street map of Brack', preserveAspectRatio: 'xMidYMid meet' });
    const setView = () => {
      root.setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`);
      // Closer in, smaller things show: street names, then the places' names.
      const z = full.w / view.w;
      root.dataset.zoom = z > 2.4 ? '3' : z > 1.5 ? '2' : '1';
      // Words and pins keep their size on screen at any zoom: --ts is map units per screen pixel.
      const px = root.getBoundingClientRect().width || 800;
      root.style.setProperty('--ts', String(Math.max(view.w / px, view.h / ((root.getBoundingClientRect().height || 500)))));
      if (!tidying) { tidying = true; requestAnimationFrame(() => { tidying = false; declutter(); }); }
    };
    let tidying = false;
    let picked = '';
    /** Labels that would sit on each other: the picked district first, then district names, then places. */
    const declutter = () => {
      const kept: DOMRect[] = [];
      const fits = (el: Element) => {
        (el as SVGElement).style.visibility = '';
        const b = el.getBoundingClientRect(); if (!b.width) return;
        const hit = kept.some((k) => b.left < k.right + 6 && b.right + 6 > k.left && b.top < k.bottom + 2 && b.bottom + 2 > k.top);
        if (hit) (el as SVGElement).style.visibility = 'hidden'; else kept.push(b);
      };
      const nameEls = [...root.querySelectorAll('.tm-names text')].sort((a, b) => Number(b.getAttribute('data-d') === picked) - Number(a.getAttribute('data-d') === picked));
      nameEls.forEach(fits);
      root.querySelectorAll('.tm-pin.on .w-place').forEach(fits);
      if (root.dataset.zoom === '3') root.querySelectorAll('.tm-pin:not(.on) .w-place').forEach(fits);
    };
    setView();
    const g = (cls: string) => { const e = svg('g', { class: cls }); root.append(e); return e; };
    const sea = svg('rect', { x: -2000, y: -2000, width: m.w + 4000, height: m.h + 4000, class: 'tm-outside' }); root.append(sea);
    root.append(svg('path', { d: m.land, class: 'tm-land' }));
    const cells = g('tm-cells');
    const byDistrict = new Map<string, SVGElement[]>();
    for (const dd of m.districts) {
      const c = svg('path', { d: dd.d, class: 'tm-cell', 'data-d': dd.name });
      c.addEventListener('click', () => select(dd.name, true));
      cells.append(c); byDistrict.set(dd.name, [c]);
    }
    const parks = g('tm-parks'); for (const p of m.parks) parks.append(svg('path', { d: p.d }));
    g('tm-minor').append(svg('path', { d: m.minor }));
    const water = g('tm-water');
    water.append(svg('path', { d: m.river, 'stroke-width': m.riverW + 8, class: 'bank' }), svg('path', { d: m.river, 'stroke-width': m.riverW }), svg('path', { d: m.canal, 'stroke-width': 16 }));
    g('tm-rail').append(svg('path', { d: m.rail, class: 'base' }), svg('path', { d: m.rail, class: 'ties' }));
    const mains = g('tm-mains');
    const casing = g('tm-casing'); mains.before(casing);
    m.mains.forEach((r, i) => {
      casing.append(svg('path', { d: r.d, class: `k-${r.kind}` }));
      mains.append(svg('path', { d: r.d, class: `k-${r.kind}`, id: `tm-road-${i}` }));
    });
    const metro = g('tm-metro'); metro.append(svg('path', { d: m.metro }));
    for (const [, x, y] of m.metroStops) metro.append(svg('circle', { cx: x, cy: y, r: 9 }));
    // Outlines over everything below, so a picked district reads at once.
    const lines = g('tm-lines');
    for (const dd of m.districts) { const l = svg('path', { d: dd.d, 'data-d': dd.name }); lines.append(l); byDistrict.get(dd.name)!.push(l); }
    // Words: the river, parks, road names along their roads, stations, towns out of Brack, then the districts.
    const words = g('tm-words');
    const text = (x: number, y: number, t: string, cls: string, extra: Record<string, string | number> = {}) => {
      const e = svg('text', { x, y, class: cls, ...extra }); e.textContent = t; words.append(e); return e;
    };
    const riverPath = svg('path', { d: m.river, id: 'tm-river' });
    const defs = svg('defs'); defs.append(riverPath); root.prepend(defs);
    const rt = svg('text', { class: 'w-river' }); const rtp = svg('textPath', { href: '#tm-river', startOffset: '22%' }); rtp.textContent = 'River Brack'; rt.append(rtp); words.append(rt);
    const rt2 = svg('text', { class: 'w-river' }); const rtp2 = svg('textPath', { href: '#tm-river', startOffset: '70%' }); rtp2.textContent = 'River Brack'; rt2.append(rtp2); words.append(rt2);
    for (const p of m.parks) text(p.at[0], p.at[1] + 6, p.name, 'w-park');
    m.mains.forEach((r, i) => {
      if (r.kind === 'side') return;
      const t = svg('text', { class: 'w-road' }); const tp = svg('textPath', { href: `#tm-road-${i}`, startOffset: '50%' }); tp.textContent = r.name; t.append(tp); words.append(t);
    });
    for (const [n, x, y] of m.stations) { words.append(svg('rect', { x: x - 9, y: y - 9, width: 18, height: 18, rx: 4, class: 'w-station-dot' })); text(x, y + 30, n, 'w-station'); }
    for (const [n, x, y] of m.towns) text(x, y, `To ${n}`, 'w-town');
    const pins = g('tm-pins');
    for (const p of m.places) {
      if (p.street || p.kind === 'property') continue;
      const pin = svg('g', { class: `tm-pin k-${p.kind}`, transform: `translate(${p.at[0]} ${p.at[1]})`, 'data-d': p.district });
      const inner = svg('g', { class: 'pi' }); pin.append(inner);
      inner.append(svg('circle', { r: 13 }));
      inner.append(svg('image', { href: `/icons/hg/${KIND_ICON[p.kind] ?? 'pin'}.webp`, x: -10, y: -10, width: 20, height: 20 }));
      const label = svg('text', { x: 0, y: 27, class: 'w-place' }); label.textContent = p.name; inner.append(label);
      const t = svg('title'); t.textContent = p.name; pin.append(t);
      pin.addEventListener('click', () => select(p.district, true));
      pins.append(pin);
    }
    const names = g('tm-names');
    for (const dd of m.districts) {
      const t = svg('text', { x: dd.at[0], y: dd.at[1], 'data-d': dd.name }); t.textContent = dd.name.toUpperCase();
      t.addEventListener('click', () => select(dd.name, true)); names.append(t);
    }

    // Pan and zoom: drag, pinch, the wheel and the buttons. Kept inside the map's box.
    // The view takes the stage's shape, so the map always fills it (no bands top and bottom on a phone).
    const asp = () => { const r = root.getBoundingClientRect(); return r.width ? r.height / r.width : full.h / full.w; };
    const clamp = () => {
      const a = asp();
      const maxW = Math.min(full.w, full.h / a);
      view.w = Math.min(maxW, Math.max(full.w / 7, view.w)); view.h = view.w * a;
      view.x = Math.min(full.x + full.w - view.w, Math.max(full.x, view.x));
      view.y = Math.min(full.y + full.h - view.h, Math.max(full.y, view.y));
      setView();
    };
    const zoomAt = (k: number, cx = view.x + view.w / 2, cy = view.y + view.h / 2) => {
      const nw = view.w * k; const nh = nw * asp();
      view = { x: cx - (cx - view.x) * (nw / view.w), y: cy - (cy - view.y) * (nh / view.h), w: nw, h: nh };
      clamp();
    };
    const toMap = (e: { clientX: number; clientY: number }): P => {
      const r = root.getBoundingClientRect();
      const s = Math.max(view.w / r.width, view.h / r.height);
      const ox = (r.width - view.w / s) / 2, oy = (r.height - view.h / s) / 2;
      return [view.x + (e.clientX - r.left - ox) * s, view.y + (e.clientY - r.top - oy) * s];
    };
    root.addEventListener('wheel', (e) => { e.preventDefault(); const [x, y] = toMap(e); zoomAt(e.deltaY > 0 ? 1.15 : 1 / 1.15, x, y); }, { passive: false });
    const ptrs = new Map<number, { x: number; y: number }>();
    let moved = 0;
    root.addEventListener('pointerdown', (e) => { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; stage.classList.add('used'); });
    root.addEventListener('pointermove', (e) => {
      const last = ptrs.get(e.pointerId); if (!last) return;
      const r = root.getBoundingClientRect(); const s = Math.max(view.w / r.width, view.h / r.height);
      if (ptrs.size === 1) {
        const dx = e.clientX - last.x, dy = e.clientY - last.y; moved += Math.abs(dx) + Math.abs(dy);
        if (moved > 6) { root.setPointerCapture(e.pointerId); view.x -= dx * s; view.y -= dy * s; clamp(); }
      } else if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()];
        const other = a === last ? b : a;
        const before = Math.hypot(last.x - other.x, last.y - other.y), after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
        if (before > 0 && after > 0) { const [x, y] = toMap({ clientX: (e.clientX + other.x) / 2, clientY: (e.clientY + other.y) / 2 }); zoomAt(before / after, x, y); }
        moved = 99;
      }
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    const up = (e: PointerEvent) => ptrs.delete(e.pointerId);
    root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
    // A drag isn't a tap: swallow the click that ends one.
    root.addEventListener('click', (e) => { if (moved > 6) { e.stopPropagation(); e.preventDefault(); } }, true);

    const zoomBtns = h('div.tm-zoom',
      h('button.icon-btn', { type: 'button', 'aria-label': 'Zoom in', on: { click: () => zoomAt(1 / 1.4) } }, icon('plus', 20)),
      h('button.icon-btn', { type: 'button', 'aria-label': 'Zoom out', on: { click: () => zoomAt(1.4) } }, icon('minus', 20)),
      h('button.icon-btn', { type: 'button', 'aria-label': 'Show the whole town', on: { click: () => { view = { ...full }; clamp(); } } }, icon('expand', 20)));
    requestAnimationFrame(() => clamp());
    addEventListener('resize', clamp);
    cleanup = () => removeEventListener('resize', clamp);
    stage.replaceChildren(root, zoomBtns, h('p.tm-hint', { 'aria-hidden': 'true' }, 'Drag to move, pinch or scroll to zoom, tap a district'));

    // The district list, in the order you meet them along the main road.
    const order = m.districts.map((x) => x.name);
    for (const name of order) chips.append(h('button.tm-chip', { type: 'button', 'data-d': name, on: { click: () => select(name, true, false) } }, name));

    function select(name: string, focus: boolean, scroll = focus): void {
      root.classList.add('picked');
      for (const [dn, els] of byDistrict) els.forEach((e) => e.classList.toggle('on', dn === name));
      root.querySelectorAll('.tm-pin').forEach((t) => t.classList.toggle('on', t.getAttribute('data-d') === name));
      names.querySelectorAll('text').forEach((t) => t.classList.toggle('on', t.getAttribute('data-d') === name));
      chips.querySelectorAll<HTMLElement>('.tm-chip').forEach((c) => c.classList.toggle('on', c.dataset.d === name));
      picked = name; requestAnimationFrame(declutter);
      const streets = m.places.filter((p) => p.district === name && p.street);
      const inside = m.places.filter((p) => p.district === name && !p.street && p.kind !== 'property');
      const forSale = m.places.filter((p) => p.district === name && p.kind === 'property').length;
      const boss = BOSS[name];
      panel.replaceChildren(...[
        h('p.tm-kicker', icon('mapPin', 16), 'District'),
        h('h2', name),
        h('p.tm-intro', INTRO[name] ?? streets[0]?.blurb ?? ''),
        boss ? h('p.tm-boss', h('span', 'Run by'), h('b', boss)) : null,
        streets.length ? h('h3', 'Streets') : null,
        h('ul.tm-streets', streets.map((s) => h('li', h('b', s.name), h('p', s.blurb), s.activities.length ? h('div.tm-tags', s.activities.map((a) => h('span', a))) : null))),
        inside.length ? h('h3', 'Places to go') : null,
        h('ul.tm-places', inside.map((p) => h('li',
          h('img', { src: `/icons/hg/${KIND_ICON[p.kind] ?? 'pin'}.webp`, alt: '', width: 36, height: 36, loading: 'lazy' }),
          h('div', h('b', p.name), h('span.k', KIND_NAME[p.kind] ?? ''), h('p', p.blurb))))),
        forSale ? h('p.tm-sale', icon('home', 16), `${forSale} ${forSale === 1 ? 'property' : 'properties'} for sale here`) : null,
      ].filter((x): x is HTMLElement => !!x));
      if (scroll && window.matchMedia('(max-width: 900px)').matches) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (focus) {
        // Frame the district.
        const b = (byDistrict.get(name)![0] as SVGGraphicsElement).getBBox();
        const x0 = b.x, x1 = b.x + b.width, y0 = b.y, y1 = b.y + b.height;
        const w = Math.max(x1 - x0 + 260, full.w / 2.6);
        view = { x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - (w * asp()) / 2, w, h: w * asp() };
        clamp();
      }
    }
    select('Home Estate', window.matchMedia('(max-width: 900px)').matches, false);
  }

  return {
    el,
    meta: { title: 'The Town', description: 'Explore the map of Brack, the town in Hard Graft: every district, who runs it, its streets and the places you can go.', image: '/img/street-3-1672.webp' },
    dispose: () => { disposed = true; cleanup(); },
  };
}
