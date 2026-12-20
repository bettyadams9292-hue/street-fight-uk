/**
 * Draws Brack for the Town page from the game's road network (src/map/network/brack.ts) into static/data/brack.json:
 * each layer as ready SVG path data, the districts, and the game's places (from static/data/map.json) put on buildings
 * in their own district. Run from the repo root after changing the network:  npx tsx website/scripts/make-brack.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { buildBrack, ROAD_WIDTH, type Road } from '../../src/map/network/brack';
import { add, dist, inPoly, mul, norm, offset, perp, resample, sub, type V } from '../../src/map/network/geometry';
import { checkNetwork } from '../../tools/map/checkNetwork';

const net = buildBrack();
const report = checkNetwork(net);
if (report.problems.length) { console.error(report.problems.join('\n')); process.exit(1); }

const f = (n: number) => (Math.round(n * 10) / 10).toString();
const P = (pts: V[], close = false) => 'M' + pts.map((p) => `${f(p[0])} ${f(p[1])}`).join('L') + (close ? 'Z' : '');
const by = (cls: Road['cls'], pred: (r: Road) => boolean = () => true) => net.roads.filter((r) => r.cls === cls && !r.ring && pred(r)).map((r) => P(r.pts)).join('');

// One-way arrows: a little triangle every 60 along the street, pointing the way it runs.
const arrows: string[] = [];
for (const r of net.roads.filter((x) => x.oneWay)) {
  const pts = resample(r.pts, 30);
  for (let i = 1; i < pts.length - 1; i += 2) {
    const d = norm(sub(pts[i + 1], pts[i - 1])), n = perp(d);
    const tip = add(pts[i], mul(d, 3)), l = add(add(pts[i], mul(d, -2)), mul(n, 2.2)), rr = add(add(pts[i], mul(d, -2)), mul(n, -2.2));
    arrows.push(P([tip, l, rr], true));
  }
}
// Zebra crossings where the High Street meets the roads, and on the main roads through the centre.
const centre = net.districts.filter((d) => d.character === 'centre');
const zebras: string[] = [];
for (const r of net.roads.filter((x) => (x.cls === 'primary' || x.cls === 'secondary') && !x.ring)) {
  const pts = resample(r.pts, 140);
  for (let i = 1; i < pts.length - 1; i++) {
    if (!centre.some((d) => inPoly(pts[i], d.poly))) continue;
    const d = norm(sub(pts[i + 1], pts[i - 1])), n = perp(d), w = ROAD_WIDTH[r.cls] / 2 - 1.5;
    for (let k = -2; k <= 2; k++) {
      const c = add(pts[i], mul(d, k * 1.8));
      zebras.push(P([add(add(c, mul(n, -w)), mul(d, -0.5)), add(add(c, mul(n, w)), mul(d, -0.5)), add(add(c, mul(n, w)), mul(d, 0.5)), add(add(c, mul(n, -w)), mul(d, 0.5))], true));
    }
  }
}
// Bridges: the deck and its parapets.
const bridges = net.bridges.map((b) => {
  const r = net.roads.find((x) => x.id === b.road)!;
  const i0 = r.pts.findIndex((p) => p === b.a), i1 = r.pts.findIndex((p) => p === b.b);
  const span = r.pts.slice(Math.max(0, i0 - 1), (i1 < 0 ? r.pts.length : i1) + 2);
  const w = ROAD_WIDTH[b.cls] / 2 + 3;
  return { deck: P(span), parapets: P(offset(span, w)) + P(offset(span, -w)), w: ROAD_WIDTH[b.cls] + 6 };
});
// Car parks: the bay lines.
const bays: string[] = [];
for (const cp of net.carParks) {
  const [a, b, , d] = cp; const along = sub(b, a), across = sub(d, a); const L = Math.hypot(...along);
  for (let s = 3; s < L; s += 3) { const p = add(a, mul(along, s / L)); bays.push(P([add(p, mul(across, 0.1)), add(p, mul(across, 0.9))])); }
}
// Parks: paths through them, a pond in the big ones.
const parkPaths: string[] = [];
const ponds: string[] = [];
net.parks.forEach((pk, i) => {
  const xs = pk.poly.map((p) => p[0]), ys = pk.poly.map((p) => p[1]);
  const c: V = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const rx = (Math.max(...xs) - Math.min(...xs)) / 2, ry = (Math.max(...ys) - Math.min(...ys)) / 2;
  const loop: V[] = []; for (let k = 0; k <= 40; k++) { const a = (k / 40) * Math.PI * 2; loop.push([c[0] + Math.cos(a) * rx * 0.62, c[1] + Math.sin(a) * ry * 0.55]); }
  parkPaths.push(P(loop), P([pk.poly[3], c, pk.poly[21]]), P([pk.poly[12], c, pk.poly[30]]));
  if (rx > 150) { const pc: V = [c[0] + rx * 0.25, c[1] + ry * 0.2]; const pond: V[] = []; for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; pond.push([pc[0] + Math.cos(a) * rx * 0.13 * (1 + 0.15 * Math.sin(a * 3 + i)), pc[1] + Math.sin(a) * ry * 0.16]); } ponds.push(P(pond, true)); }
});
// The game's places, each on a building in its own district, near its middle.
const game = JSON.parse(readFileSync(new URL('../static/data/map.json', import.meta.url), 'utf8')) as { places: { name: string; district: string; kind: string; street: boolean; blurb: string; activities: string[] }[] };
const taken = new Set<number>();
const places: unknown[] = [];
for (const p of game.places) {
  const d = net.districts.find((x) => x.name === p.district); if (!d) continue;
  const cand = net.buildings.map((b, i) => ({ i, c: mul(b.pts.reduce((n, q) => add(n, q), [0, 0] as V), 1 / b.pts.length) }))
    .filter((x) => !taken.has(x.i) && inPoly(x.c, d.poly) && ![...taken].some((t) => dist(net.buildings[t].pts[0], x.c) < 40))
    .sort((a, b) => dist(a.c, d.at) - dist(b.c, d.at));
  const pick = cand[Math.min(cand.length - 1, Math.floor(places.length % 3))] ?? null;
  if (!pick) continue;
  taken.add(pick.i);
  places.push({ ...p, at: pick.c.map((n) => Math.round(n)) });
}
const kinds = ['house', 'terrace', 'flats', 'shop', 'shed', 'box', 'tower', 'civic', 'ruin'] as const;
const out = {
  w: net.w, h: net.h,
  river: P(net.riverPoly, true), basins: net.basins.map((b) => P(b, true)).join(''),
  parks: net.parks.map((p) => ({ name: p.name, d: P(p.poly, true), at: p.poly.reduce((n, q) => add(n, mul(q, 1 / p.poly.length)), [0, 0] as V).map(Math.round) })),
  parkPaths: parkPaths.join(''), ponds: ponds.join(''),
  rail: P(net.rail),
  buildings: Object.fromEntries(kinds.map((k) => [k, net.buildings.filter((b) => b.kind === k).map((b) => P(b.pts, true)).join('')])),
  carParks: net.carParks.map((c) => P(c, true)).join(''), bays: bays.join(''),
  roads: {
    service: by('service'), residential: by('residential'), pedestrian: by('pedestrian'),
    secondary: by('secondary'), primary: by('primary'),
    rings: net.roundabouts.filter((r) => !r.mini).map((r) => ({ at: r.at.map(Math.round), r: r.r })),
    minis: net.roundabouts.filter((r) => r.mini).map((r) => ({ at: r.at.map(Math.round), r: r.r })),
    culs: net.roads.filter((r) => r.culDeSac).map((r) => r.pts[r.pts.length - 1].map(Math.round)),
  },
  names: net.roads.filter((r) => r.name && (r.cls === 'primary' || r.cls === 'secondary') && !r.ring && r.pts.length > 20).map((r) => ({ name: r.name, d: P(r.pts) })),
  arrows: arrows.join(''), zebras: zebras.join(''), bridges,
  districts: net.districts.map((d) => ({ name: d.name, d: P(d.poly, true), at: d.at, character: d.character })),
  places,
  stats: report.stats,
};
writeFileSync(new URL('../static/data/brack.json', import.meta.url), JSON.stringify(out));
console.log(`brack.json: ${(JSON.stringify(out).length / 1024).toFixed(0)} KB`, report.stats);
