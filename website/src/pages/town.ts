/**
 * The Town: Brack from above, drawn from the game's road network (src/map/network/brack.ts, dumped to
 * static/data/brack.json by scripts/make-brack.ts): every street, junction, roundabout, bridge and building. Tap a district on the map or in the list and the panel tells you about it: who runs
 * it, its streets, and the places you can walk into.
 */
import { h, icon } from '../lib/dom.js';
import type { Page } from '../lib/router.js';
import { pageHead, playButton } from './shared.js';

type P = [number, number];
interface Place { name: string; district: string; kind: string; street: boolean; at: P; blurb: string; activities: string[] }
interface Brack {
  w: number; h: number; river: string; basins: string; rail: string; parkPaths: string; ponds: string;
  parks: { name: string; d: string; at: P }[];
  buildings: Record<string, string>; carParks: string; bays: string;
  roads: Record<'service' | 'residential' | 'pedestrian' | 'secondary' | 'primary', string> & { rings: { at: P; r: number }[]; minis: { at: P; r: number }[]; culs: P[] };
  names: { name: string; d: string }[]; arrows: string; zebras: string; bridges: { deck: string; parapets: string; w: number }[];
  districts: { name: string; d: string; at: P; character: string }[]; places: Place[];
}

/** Who runs each district (the story's bosses). */
const BOSS: Record<string, string> = {
  'High Street': 'The Gaffer', 'City Centre': 'The Ratcatcher', 'Industrial Quarter': 'Sully Kane', Hollins: 'The Estate King',
  'Old Market': 'Maureen Doyle', 'Canal Docks': 'Big Lenny', 'Abandoned Factory': 'Kasia Nowak', Kingsway: 'Dean Pryce', Kirkgate: 'Carl Briggs',
  'Neon Mile': 'Simone', 'Deep Line': 'The Underground King', 'The Pit': 'Big Dunc', 'Dunc’s Territory': 'Big Dunc', 'Hale House': 'Nobody will say',
};
/** A line for each district of Brack. The rest fall back to their first street's own words. */
const INTRO: Record<string, string> = {
  'Home Estate': 'You know every garage on Tanner Road, and which ones not to stand in front of.',
  'High Street': 'Weatherspoons, a chippy, a bookies and Peaky Barbers, with the Gaffer taking money off everybody who walks past them.',
  'Back Alleys': 'The short cut from the High Street. Nails and Dodgy Del have work going, if you don’t ask what’s in the parcel.',
  'Industrial Quarter': 'Sully Kane runs Hard Knocks, the boxing gym. Ask him what’s in the cellar once you’ve beaten him.',
  'The Subway': 'It’s quicker than crossing the ring road. That’s the best anyone can say for it.',
  'City Centre': 'Market Square has a bank, a casino, a pawn shop and a police station. Some nights people visit them in that order.',
  Hollins: 'Shaz does tattoos by the garages. The Estate King does everything else.',
  'Leisure Park': 'Five-a-side, the skate park and Mrs Okafor, who’s taught half the town to kick and regrets some of them.',
  Kirkgate: 'Quiet until Saturday.',
  'Old Market': 'Maureen Doyle’s had this market forty years. Pay your rent, mind the barrows and don’t call her love.',
  'Canal Docks': 'Everything comes in on the water. Not all of it’s written down.',
  'Trading Estate': 'Arnold Shark will do you a deal on a motor. Count your fingers after.',
  'Abandoned Factory': 'Harrow & Lowe shut years ago. The lights are on, though.',
  Kingsway: 'Sixties concrete, a row of shops and one man taking a cut from every till.',
  'Riverside Centre': 'The clean part of town. H. Sterling keeps the good watches in the window to see who looks.',
  'Multi-storey': 'Somebody’s car alarm has been going since Tuesday. The view off the roof’s worth it.',
  'Neon Mile': 'Get in with the pass, get out how you can.',
  'Deep Line': 'Silas Crane calls himself the Underground King. He’s got people waiting in the service hatches.',
  'Hale House': 'Big gates at the far end of the road. The money from all the other streets goes through them.',
  'Saltmere Road': 'Neat hedges, all the way out to the seaside.',
  'Ironbridge Fields': 'People move here so nothing will happen to them.',
  'Crown Heights': 'A town of its own, out past the big houses. They’ve got somebody running theirs as well.',
  'Dunc’s Territory': 'You’ll know when you’ve crossed into it. People stop looking at you.',
  'The Pit': 'Big Dunc’s. He knows you’re coming.',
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
  const stage = h('div.tm-stage', h('p.tm-loading', 'Unfolding the map…'));
  const panel = h('aside.tm-panel', { 'aria-live': 'polite' });
  const chips = h('div.tm-chips', { role: 'list', 'aria-label': 'Districts' });
  let disposed = false;
  let cleanup = () => {};

  const el = h('div.town-page',
    pageHead('The Town', 'Every street in Brack, who’s in charge of it and what’s worth stopping for. Tap somewhere.', 3),
    h('section.sec.tm-sec', { 'aria-label': 'Map of Brack' }, h('div.wrap',
      h('div.tm-layout', h('div.tm-mapcol', stage, chips), panel),
      h('p.tm-foot', 'You can look at all of it from here. In the game you’ll have to get past the people who run it first.'),
      h('div.controls-row', { style: { marginTop: '24px' } }, playButton(), h('a.btn', { href: '/wiki' }, 'How to get by here')),
    )),
  );

  void fetch('/data/brack.json').then((r) => r.json() as Promise<Brack>).then((m) => { if (!disposed) build(m); }).catch(() => {
    stage.replaceChildren(h('p.tm-loading', 'The map didn’t load. Refresh the page to try again.'));
  });

  function build(m: Brack): void {
    const full = { x: 0, y: 0, w: m.w, h: m.h };
    let view = { ...full };
    const root = svg('svg', { class: 'tm-svg', role: 'img', 'aria-label': 'Street map of Brack', preserveAspectRatio: 'xMidYMid meet' });
    const setView = () => {
      root.setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`);
      const z = full.w / view.w;
      root.dataset.zoom = z > 3.2 ? '3' : z > 1.7 ? '2' : '1';
      const r = root.getBoundingClientRect();
      root.style.setProperty('--ts', String(Math.max(view.w / (r.width || 800), view.h / (r.height || 500))));
      if (!tidying) { tidying = true; requestAnimationFrame(() => { tidying = false; declutter(); }); }
    };
    let tidying = false;
    let picked = '';
    const declutter = () => {
      const kept: DOMRect[] = [];
      const fits = (el: Element) => {
        (el as SVGElement).style.visibility = '';
        const b = el.getBoundingClientRect(); if (!b.width) return;
        const hit = kept.some((k) => b.left < k.right + 4 && b.right + 4 > k.left && b.top < k.bottom + 2 && b.bottom + 2 > k.top);
        if (hit) (el as SVGElement).style.visibility = 'hidden'; else kept.push(b);
      };
      [...root.querySelectorAll('.tm-names g.nm')].sort((a, b) => Number(b.getAttribute('data-d') === picked) - Number(a.getAttribute('data-d') === picked)).forEach(fits);
      root.querySelectorAll('.w-park').forEach(fits);
      root.querySelectorAll('.tm-pin.on .w-place').forEach(fits);
      if (root.dataset.zoom === '3') root.querySelectorAll('.tm-pin:not(.on) .w-place').forEach(fits);
      if (root.dataset.zoom !== '1') root.querySelectorAll('.w-road').forEach(fits);
    };
    const g = (cls: string) => { const e = svg('g', { class: cls }); root.append(e); return e; };
    const path = (parent: SVGElement, d: string, cls = '', extra: Record<string, string | number> = {}) => { const e = svg('path', { d, class: cls, ...extra }); parent.append(e); return e; };
    root.append(svg('rect', { x: -4000, y: -4000, width: m.w + 8000, height: m.h + 8000, class: 'tm-land' }));
    const defs = svg('defs'); root.append(defs);
    // Water, parks, car parks and buildings first, then the roads in order of size, then markings and words.
    const parks = g('tm-parks'); for (const p of m.parks) path(parks, p.d);
    path(g('tm-parkpaths'), m.parkPaths);
    const water = g('tm-water'); path(water, m.river); path(water, m.basins); path(water, m.ponds);
    path(g('tm-carparks'), m.carParks); path(g('tm-bays'), m.bays);
    const blds = g('tm-blds');
    for (const [kind, d] of Object.entries(m.buildings)) if (d) path(blds, d, `b-${kind}`);
    const rail = g('tm-rail'); path(rail, m.rail, 'base'); path(rail, m.rail, 'ties');
    const casing = g('tm-casing'), fill = g('tm-fill');
    for (const cls of ['service', 'residential', 'pedestrian', 'secondary', 'primary'] as const) {
      path(casing, m.roads[cls], `c-${cls}`); path(fill, m.roads[cls], `f-${cls}`);
    }
    const ringsC = g('tm-rings');
    for (const r of m.roads.rings) {
      ringsC.append(svg('circle', { cx: r.at[0], cy: r.at[1], r: r.r, class: 'rb-case' }), svg('circle', { cx: r.at[0], cy: r.at[1], r: r.r, class: 'rb-road' }),
        svg('circle', { cx: r.at[0], cy: r.at[1], r: r.r - 13, class: 'rb-island' }), svg('circle', { cx: r.at[0], cy: r.at[1], r: r.r - 11, class: 'rb-mark' }));
    }
    for (const r of m.roads.minis) ringsC.append(svg('circle', { cx: r.at[0], cy: r.at[1], r: 3.2, class: 'rb-mini' }));
    for (const c of m.roads.culs) ringsC.append(svg('circle', { cx: c[0], cy: c[1], r: 7, class: 'cul' }));
    const bridges = g('tm-bridges');
    for (const b of m.bridges) { path(bridges, b.deck, 'deck', { 'stroke-width': b.w }); path(bridges, b.parapets, 'parapet'); }
    path(g('tm-mark'), m.roads.primary, 'centre-line');
    path(g('tm-zebras'), m.zebras); path(g('tm-arrows'), m.arrows);
    // Road names along their roads (shown once zoomed in).
    const words = g('tm-words');
    m.names.forEach((n, i) => {
      defs.append(svg('path', { id: `tm-n${i}`, d: n.d }));
      const t = svg('text', { class: 'w-road' }); const tp = svg('textPath', { href: `#tm-n${i}`, startOffset: '50%' }); tp.textContent = n.name; t.append(tp); words.append(t);
    });
    for (const p of m.parks) { const t = svg('text', { x: p.at[0], y: p.at[1], class: 'w-park' }); t.textContent = p.name.toUpperCase(); words.append(t); }
    // District outlines: hit areas, and the picked one lit.
    const cells = g('tm-cells');
    const byDistrict = new Map<string, SVGElement[]>();
    for (const dd of m.districts) {
      const c = path(cells, dd.d, 'tm-cell', { 'data-d': dd.name });
      c.addEventListener('click', () => select(dd.name, true));
      byDistrict.set(dd.name, [c]);
    }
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
    // District names in dark plates, as on a printed map.
    const names = g('tm-names');
    for (const dd of m.districts) {
      const grp = svg('g', { 'data-d': dd.name, class: 'nm', transform: `translate(${dd.at[0]} ${dd.at[1]})` });
      const inner = svg('g', { class: 'ni' }); grp.append(inner);
      const t = svg('text', { x: 0, y: 0 }); t.textContent = dd.name.toUpperCase();
      inner.append(svg('rect', { class: 'plate' }), t);
      grp.addEventListener('click', () => select(dd.name, true));
      names.append(grp);
    }
    requestAnimationFrame(() => names.querySelectorAll<SVGGElement>('g.ni').forEach((gi) => {
      const t = gi.querySelector('text')!; const b = t.getBBox();
      const r = gi.querySelector('rect')!; r.setAttribute('x', String(b.x - 6)); r.setAttribute('y', String(b.y - 3)); r.setAttribute('width', String(b.width + 12)); r.setAttribute('height', String(b.height + 6));
    }));
    setView();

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
    stage.replaceChildren(root, zoomBtns, h('p.tm-hint', { 'aria-hidden': 'true' }, 'Drag it about, pinch or scroll to zoom, tap a district'));

    // The district list, in the order you meet them along the main road.
    const order = m.districts.map((x) => x.name);
    for (const name of order) chips.append(h('button.tm-chip', { type: 'button', 'data-d': name, on: { click: () => select(name, true, false) } }, name));

    function select(name: string, focus: boolean, scroll = focus): void {
      root.classList.add('picked');
      for (const [dn, els] of byDistrict) els.forEach((e) => e.classList.toggle('on', dn === name));
      names.querySelectorAll('g.nm').forEach((t) => t.classList.toggle('on', t.getAttribute('data-d') === name));
      root.querySelectorAll('.tm-pin').forEach((t) => t.classList.toggle('on', t.getAttribute('data-d') === name));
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
        boss ? h('p.tm-boss', h('span', 'Answers to'), h('b', boss)) : null,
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
    meta: { title: 'The Town', description: 'The map of Brack: every street in Hard Graft, who’s in charge of it and where to get a haircut.', image: '/img/street-3-1672.webp' },
    dispose: () => { disposed = true; cleanup(); },
  };
}
