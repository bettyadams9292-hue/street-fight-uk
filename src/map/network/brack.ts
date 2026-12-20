/**
 * Brack from above: the town's road network as real connected data, laid out like a Tyneside town that grew over a
 * century and a half. The River Brack runs through the middle with four road bridges; the old centre (the High
 * Street, Old Market, Back Alleys) is a dense knot of narrow streets with a pedestrianised High Street and one-way
 * streets; Victorian terraces run in long parallel rows; the 1930s estates curve in crescents; the 1960s estates hang
 * off spine roads in cul-de-sacs; the industrial and trading estates sit on big blocks with service roads.
 *
 * Deterministic: the same town every time (one seed). Nothing here touches three.js, so the website, tools and tests
 * can all build it. Roads are polylines with a class; `buildGraph` turns them into nodes (junctions, roundabout entries,
 * dead ends) and edges, and `checkNetwork` (tools/map/checkNetwork.ts, tests/brackNetwork.test.ts) proves it hangs
 * together: one connected network, roundabouts joined, no buildings on roads.
 *
 * Units are metres-ish: the sheet is 3200 × 2000 (about 4 km by 2.5 km).
 */
import { add, clipConvex, cross, dist, inPoly, lineDist, mul, norm, perp, resample, rng, SegGrid, smooth, sub, type V } from './geometry';

export type RoadClass = 'primary' | 'secondary' | 'residential' | 'service' | 'pedestrian';
export type Character = 'centre' | 'terrace' | 'semi' | 'council' | 'industrial' | 'retail' | 'docks' | 'derelict' | 'villa';

export interface Road {
  id: number;
  name?: string;
  cls: RoadClass;
  pts: V[];
  district?: string;
  oneWay?: boolean;
  /** Ends in a turning head on purpose. */
  culDeSac?: boolean;
  /** Ring of a roundabout. */
  ring?: boolean;
}
export interface Roundabout { at: V; r: number; mini: boolean; name?: string }
export interface Bridge { road: number; a: V; b: V; cls: RoadClass }
export interface Building { pts: V[]; kind: 'house' | 'terrace' | 'flats' | 'shop' | 'shed' | 'box' | 'tower' | 'civic' | 'ruin' }
export interface DistrictArea { name: string; poly: V[]; at: V; character: Character }
export interface Park { name: string; poly: V[] }
export interface Network {
  w: number; h: number;
  river: V[]; riverPoly: V[]; basins: V[][];
  parks: Park[]; rail: V[];
  roads: Road[]; roundabouts: Roundabout[]; bridges: Bridge[];
  buildings: Building[]; carParks: V[][];
  districts: DistrictArea[];
}

export const W = 3200, H = 2000;
export const ROAD_WIDTH: Record<RoadClass, number> = { primary: 22, secondary: 15, residential: 9, service: 7, pedestrian: 9 };

// ------------------------------------------------------------------------------------------- the land
const RIVER_CTL: V[] = [[-40, 980], [300, 990], [640, 1010], [940, 1050], [1200, 1110], [1420, 1150], [1700, 1180], [1950, 1150], [2200, 1090], [2480, 1075], [2760, 1090], [3000, 1075], [3240, 1060]];

const DISTRICTS: [string, V, Character][] = [
  ['Kirkgate', [430, 600], 'terrace'],
  ['Leisure Park', [880, 300], 'retail'],
  ['Hollins', [1120, 110], 'council'],
  ['Home Estate', [1430, 300], 'semi'],
  ['Industrial Quarter', [2140, 250], 'industrial'],
  ['Trading Estate', [2800, 320], 'retail'],
  ['High Street', [1500, 790], 'centre'],
  ['Back Alleys', [1760, 620], 'centre'],
  ['Old Market', [2030, 780], 'centre'],
  ['City Centre', [1660, 960], 'centre'],
  ['Riverside Centre', [980, 820], 'retail'],
  ['The Subway', [1290, 960], 'terrace'],
  ['Canal Docks', [2400, 940], 'docks'],
  ['Kingsway', [260, 1250], 'retail'],
  ['Neon Mile', [720, 1300], 'centre'],
  ['Multi-storey', [460, 1560], 'retail'],
  ['Abandoned Factory', [1080, 1500], 'derelict'],
  ['Deep Line', [1440, 1560], 'council'],
  ['The Pit', [1900, 1400], 'terrace'],
  ['Dunc’s Territory', [2300, 1640], 'council'],
  ['Hale House', [2700, 1280], 'villa'],
  ['Saltmere Road', [3040, 820], 'semi'],
  ['Ironbridge Fields', [700, 1820], 'semi'],
  ['Crown Heights', [2800, 1800], 'semi'],
];

const PARKS: [string, V, number, number, number][] = [
  ['Victoria Park', [330, 250], 230, 165, 1],
  ['Brack Common', [1780, 1700], 250, 140, 2],
  ['Hale Park', [2850, 1520], 210, 165, 3],
  ['Kirkgate Rec', [640, 640], 70, 50, 4],
  ['St Mary’s Green', [1640, 450], 50, 36, 5],
  ['Leazes Allotments', [1240, 1760], 80, 45, 6],
];

// Main roads, as a highways engineer would lay them: [name, class, control points]. Roundabouts sit on their joins.
const RB: Record<string, V> = {
  victoria: [660, 420], highWest: [1256, 610], oldMarket: [2360, 790], industrial: [2440, 450], trading: [2960, 600],
  east: [2770, 880], southBridge: [1360, 1290], south: [1176, 1880], kirkgate: [870, 1310],
};
const MAINS: [string, RoadClass, V[]][] = [
  ['Brack Road', 'primary', [[-40, 430], [300, 425], RB.victoria, [940, 505], RB.highWest, [1480, 670], [1760, 740], [2060, 780], RB.oldMarket, RB.east, [3000, 950], [3240, 985]]],
  ['Northgate Road', 'primary', [[1830, -40], [1730, 280], [1620, 540], [1500, 820], [1420, 1000], [1390, 1150], RB.southBridge, [1290, 1580], RB.south, [1150, 2040]]],
  ['Industrial Way', 'primary', [[2490, -40], RB.industrial, RB.oldMarket, [2250, 950], [2150, 1080], [2140, 1250], [2170, 1460], [2240, 1720], [2300, 2040]]],
  ['South Road', 'primary', [[-40, 1225], [300, 1240], [600, 1290], RB.kirkgate, [1100, 1300], RB.southBridge, [1700, 1330], [2140, 1250], [2450, 1215], [2700, 1180], [3000, 1220], [3240, 1240]]],
  ['Kirkgate Road', 'primary', [[-40, 790], [380, 800], [720, 860], [900, 950], [935, 1030], [900, 1160], RB.kirkgate, [850, 1600], [800, 2040]]],
  ['Saltmere Road', 'primary', [[3240, 560], RB.trading, RB.industrial]],
  ['Hale Way', 'primary', [RB.trading, [2900, 750], RB.east, [2745, 1040], [2700, 1180], [2640, 1450], [2580, 2040]]],
  ['Victoria Road', 'secondary', [[600, -40], [640, 200], RB.victoria]],
  ['Leazes Road', 'secondary', [RB.victoria, [700, 620], [720, 860]]],
  ['Station Road', 'secondary', [[940, 505], [990, 260], [1040, -40]]],
  ['Tanner Road', 'secondary', [RB.highWest, [1300, 380], [1380, 150], [1420, -40]]],
  ['Market Street', 'secondary', [[1730, 280], [2000, 340], RB.industrial]],
  ['Quayside', 'secondary', [[2060, 780], [2150, 900], [2250, 950]]],
  ['Neon Mile', 'secondary', [[300, 1240], [430, 1420], [700, 1500], [1000, 1480], [1290, 1580]]],
  ['Common Road', 'secondary', [[1700, 1330], [1760, 1560], [1900, 1840], [2000, 2040]]],
  ['Hale Lane', 'secondary', [[2700, 1180], [2900, 1100], [3240, 1080]]],
  ['Kirkgate Lane', 'secondary', [[300, 425], [260, 650], [380, 800]]],
  ['Pit Lane', 'secondary', [[2140, 1250], [1950, 1420], [1760, 1560]]],
  ['Fields Road', 'secondary', [[300, 1240], [260, 1600], [300, 2040]]],
  ['Ironbridge Road', 'secondary', [[300, 1880], [700, 1840], RB.south, [1500, 1930], [1900, 1860]]],
  ['Crown Road', 'secondary', [[2580, 1700], [2900, 1720], [3240, 1700]]],
  ['Saltmere Lane', 'secondary', [[2960, 600], [3060, 300], [3100, -40]]],
];
/** The old High Street: pedestrianised, through the middle of the centre. */
const HIGH_STREET: V[] = [[1330, 770], [1440, 800], [1560, 820], [1680, 830]];

// --------------------------------------------------------------------------------------------- build
export function buildBrack(seed = 1977): Network {
  const rnd = rng(seed);
  const river = smooth(RIVER_CTL, 14);
  const riverW = (p: V) => 74 + 16 * Math.sin(p[0] / 310);
  const north = river.map((p, i) => add(p, mul(perp(norm(sub(river[Math.min(river.length - 1, i + 1)], river[Math.max(0, i - 1)]))), -riverW(p) / 2)));
  const south = river.map((p, i) => add(p, mul(perp(norm(sub(river[Math.min(river.length - 1, i + 1)], river[Math.max(0, i - 1)]))), riverW(p) / 2)));
  const riverPoly = [...north, ...south.slice().reverse()];
  // Canal Docks: three basins cut back from the north bank.
  const basins: V[][] = [[2300, 960, 70, 90], [2400, 950, 60, 110], [2495, 970, 70, 80]].map(([x, y, w, h]) => [[x - w / 2, y - h], [x + w / 2, y - h], [x + w / 2, y + 20], [x - w / 2, y + 20]] as V[]);
  const parks: Park[] = PARKS.map(([name, c, rx, ry, k]) => {
    const r2 = rng(k * 97);
    const ph = r2() * 6;
    const poly: V[] = [];
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const f = 1 + 0.1 * Math.sin(a * 3 + ph) + 0.06 * Math.cos(a * 5 + ph) + 0.03 * Math.sin(a * 9);
      poly.push([c[0] + Math.cos(a) * rx * f, c[1] + Math.sin(a) * ry * f]);
    }
    return { name, poly };
  });
  const rail = smooth([[-40, 560], [400, 560], [900, 640], [1300, 700], [1560, 600], [1900, 520], [2300, 560], [2700, 500], [3240, 470]], 14);

  const inWater = (p: V, pad = 0) => inPoly(p, riverPoly) || lineDist(p, river) < riverW(p) / 2 + pad || basins.some((b) => inPoly(p, b));
  const inPark = (p: V) => parks.some((pk) => inPoly(p, pk.poly));

  // Roads so far, in a grid, for "is there a road here".
  const roads: Road[] = [];
  const grid = new SegGrid<Road>(48);
  let nextId = 1;
  const addRoad = (r: Omit<Road, 'id'>): Road => { const road = { ...r, id: nextId++ }; roads.push(road); grid.addLine(road.pts, road); return road; };

  // ---- roundabouts: main roads are cut at the circle, the ring joins them
  const roundabouts: Roundabout[] = Object.entries(RB).map(([name, at]) => ({ at, r: 30, mini: false, name }));
  const cutAtRoundabouts = (pts: V[]): V[][] => {
    const runs: V[][] = []; let cur: V[] = [];
    const fine = resample(pts, 6);
    for (const p of fine) {
      const rb = roundabouts.find((r) => dist(p, r.at) < r.r);
      if (rb) {
        if (cur.length) { const last = cur[cur.length - 1]; cur.push(add(rb.at, mul(norm(sub(last, rb.at)), rb.r))); runs.push(cur); cur = []; }
        continue;
      }
      if (!cur.length) {
        const rb2 = roundabouts.find((r) => dist(p, r.at) < r.r + 8);
        if (rb2) cur.push(add(rb2.at, mul(norm(sub(p, rb2.at)), rb2.r)));
      }
      cur.push(p);
    }
    if (cur.length > 1) runs.push(cur);
    return runs.filter((r) => r.length > 1);
  };
  for (const [name, cls, ctl] of MAINS) for (const run of cutAtRoundabouts(smooth(ctl, 10))) addRoad({ name, cls, pts: run });
  for (const rb of roundabouts) {
    const ring: V[] = [];
    for (let i = 0; i <= 32; i++) { const a = (i / 32) * Math.PI * 2; ring.push([rb.at[0] + Math.cos(a) * rb.r, rb.at[1] + Math.sin(a) * rb.r]); }
    addRoad({ cls: 'primary', pts: ring, ring: true, name: undefined });
  }
  // Embankments on both banks, where nothing is in the way.
  for (const side of [-1, 1]) {
    const bank = river.map((p, i) => add(p, mul(perp(norm(sub(river[Math.min(river.length - 1, i + 1)], river[Math.max(0, i - 1)]))), side * (riverW(p) / 2 + 22))));
    let cur: V[] = [];
    const flush = () => { if (cur.length > 8) addRoad({ name: side < 0 ? 'North Embankment' : 'South Quay', cls: 'secondary', pts: cur }); cur = []; };
    for (const p of resample(bank, 8)) {
      if (p[0] < 0 || p[0] > W || basins.some((b) => inPoly(p, b) || lineDist(p, b.concat([b[0]])) < 16) || roundabouts.some((r) => dist(p, r.at) < r.r + 14)) { flush(); continue; }
      cur.push(p);
    }
    flush();
  }

  // ---- districts: each the area nearest its middle, on its own bank of the river
  const sheet: V[] = [[0, 0], [W, 0], [W, H], [0, H]];
  const northSide: V[] = [[-60, -60], [W + 60, -60], [W + 60, north[north.length - 1][1]], ...north.slice().reverse(), [-60, north[0][1]]];
  const southSide: V[] = [[-60, south[0][1]], ...south, [W + 60, south[south.length - 1][1]], [W + 60, H + 60], [-60, H + 60]];
  const isNorth = (p: V) => p[1] < river.reduce((best, q) => (Math.abs(q[0] - p[0]) < Math.abs(best[0] - p[0]) ? q : best))[1];
  const districts: DistrictArea[] = DISTRICTS.map(([name, at, character], i) => {
    let cell = sheet;
    DISTRICTS.forEach(([, o], j) => {
      if (i === j || isNorth(o) !== isNorth(at)) return;
      const m = mul(add(at, o), 0.5), dir = norm(sub(at, o)), t = perp(dir);
      const half: V[] = [add(m, mul(t, 9000)), add(add(m, mul(t, 9000)), mul(dir, 9000)), add(add(m, mul(t, -9000)), mul(dir, 9000)), add(m, mul(t, -9000))];
      cell = clipConvex(cell, half);
    });
    const poly = clipConvex(isNorth(at) ? northSide : southSide, cell);
    return { name, at, character, poly };
  });
  const districtAt = (p: V) => districts.find((d) => inPoly(p, d.poly));

  // ---- local streets, district by district, in the pattern of what was built there
  const mainHalf = (r: Road) => ROAD_WIDTH[r.cls] / 2;
  const blocked = (p: V, d: DistrictArea) => !inPoly(p, d.poly) || inWater(p, 14) || inPark(p);
  /** Lay a street through the district, cut where it meets water, parks, the district's edge or a main road. */
  const lay = (pts: V[], d: DistrictArea, cls: RoadClass, opts: Partial<Road> = {}, gaps = 0) => {
    const fine = resample(pts, 5);
    let cur: V[] = [];
    let skip = 0;
    const flush = () => { if (cur.length > 4) pending.push({ cls, pts: cur, district: d.name, ...opts }); cur = []; };
    for (const p of fine) {
      if (skip > 0) { skip--; continue; }
      if (gaps && cur.length > 8 && rnd() < gaps / 8) { flush(); skip = 3 + Math.floor(rnd() * 5); continue; }
      if (blocked(p, d)) { flush(); continue; }
      const near = grid.near(p, 20).filter((s) => s.item.cls === 'primary' || s.item.cls === 'secondary' || s.item.cls === 'pedestrian');
      const hit = near.some((s) => { const dd = lineDist(p, [s.a, s.b]); return dd < mainHalf(s.item) + 5; });
      if (hit) { if (cur.length) cur.push(p); flush(); continue; }
      if (!cur.length) {
        // Starting just after a main road: begin on it, so the street meets it.
        const back = near.find((s) => lineDist(p, [s.a, s.b]) < mainHalf(s.item) + 12);
        if (back) cur.push(p);
      }
      cur.push(p);
    }
    flush();
  };
  const pending: Omit<Road, 'id'>[] = [{ name: 'High Street', cls: 'pedestrian', pts: smooth(HIGH_STREET, 8), district: 'High Street' }];
  const box = (poly: V[]) => { const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; };

  for (const d of districts) {
    const b = box(d.poly);
    const span = Math.hypot(b.x1 - b.x0, b.y1 - b.y0);
    const ang = rnd() * Math.PI;
    const u: V = [Math.cos(ang), Math.sin(ang)], v = perp(u);
    const c = d.at;
    const along = (s: number, t0: number, t1: number, wobble = 0, wl = 400, step = 20): V[] => {
      const out: V[] = [];
      for (let t = t0; t <= t1; t += step) out.push(add(add(c, mul(v, s + wobble * Math.sin((t / wl) * Math.PI * 2 + s))), mul(u, t)));
      return out;
    };
    const R = span;
    switch (d.character) {
      case 'terrace': {
        // Long parallel streets 44 apart, cross streets every 150 or so: the Victorian grid, never quite square.
        for (let s = -R; s <= R; s += 44) lay(along(s, -R, R, 3, 900), d, 'residential');
        for (let t = -R; t <= R; t += 140 + rnd() * 60) lay([add(add(c, mul(u, t)), mul(v, -R)), add(add(c, mul(u, t + 20 * (rnd() - 0.5))), mul(v, R))], d, 'residential', {}, 0.12);
        break;
      }
      case 'centre': {
        // Old streets: a tight, slightly skewed grid in two directions, some one-way, with service lanes behind.
        const skew = (rnd() - 0.5) * 0.35;
        const u2: V = norm(add(u, mul(v, skew)));
        for (let s = -R; s <= R; s += 30 + rnd() * 34) lay(along(s, -R, R, 6 + rnd() * 10, 260 + rnd() * 200), d, 'residential', { oneWay: rnd() < 0.3 }, 0.22);
        for (let t = -R; t <= R; t += 34 + rnd() * 40) {
          const k = (rnd() - 0.5) * 0.4;
          const w2 = norm(add(u2, mul(v, k)));
          lay([add(add(c, mul(w2, t)), mul(v, -R)), add(add(c, mul(w2, t + (rnd() - 0.5) * 30)), mul(v, R))], d, 'residential', { oneWay: rnd() < 0.25 }, 0.3);
        }
        break;
      }
      case 'semi': case 'villa': {
        // 1930s crescents: gently curving roads 64 apart, a few closes off them.
        const gap = d.character === 'villa' ? 90 : 64;
        for (let s = -R; s <= R; s += gap) lay(along(s, -R, R, 26, 520, 14), d, 'residential');
        for (let t = -R; t <= R; t += 230 + rnd() * 80) lay([add(add(c, mul(u, t)), mul(v, -R)), add(add(c, mul(u, t + 30)), mul(v, R))], d, 'residential');
        break;
      }
      case 'council': {
        // 1960s: a winding spine, closes off it each side ending in turning heads, a loop or two.
        for (let s = -R * 0.6; s <= R * 0.6; s += 150) {
          lay(along(s, -R, R, 40, 700, 14), d, 'residential');
          for (let t = -R; t <= R; t += 70 + rnd() * 30) {
            const base = add(add(c, mul(v, s + 40 * Math.sin((t / 700) * Math.PI * 2 + s))), mul(u, t));
            for (const side of [-1, 1]) if (rnd() < 0.7) {
              const len = 45 + rnd() * 30;
              lay([base, add(base, mul(v, side * len * 0.6)), add(add(base, mul(v, side * len)), mul(u, (rnd() - 0.5) * 30))], d, 'residential', { culDeSac: true });
            }
          }
        }
        break;
      }
      case 'industrial': case 'docks': case 'derelict': case 'retail': {
        // Big blocks: access roads 140–190 apart, service spurs into the yards.
        const gap = d.character === 'retail' ? 170 : 140;
        for (let s = -R; s <= R; s += gap) lay(along(s, -R, R, 0, 1000, 20), d, d.character === 'retail' ? 'residential' : 'service');
        for (let t = -R; t <= R; t += 220 + rnd() * 80) lay([add(add(c, mul(u, t)), mul(v, -R)), add(add(c, mul(u, t)), mul(v, R))], d, 'service');
        break;
      }
    }
  }

  // ---- join it up: every street end meets a road, ends in a turning head on purpose, or is cut back
  const localGrid = new SegGrid<number>(40);
  pending.forEach((r, i) => localGrid.addLine(r.pts, i));
  const snapEnd = (r: Omit<Road, 'id'>, idx: number, end: 0 | 1): boolean => {
    const p = end === 0 ? r.pts[0] : r.pts[r.pts.length - 1];
    const q = end === 0 ? r.pts[1] : r.pts[r.pts.length - 2];
    const dir = norm(sub(p, q));
    let best: { at: V; d: number } | null = null;
    const REACH = 110;
    const tryHit = (a: V, b: V) => {
      const h = cross(p, add(p, mul(dir, REACH)), a, b);
      if (h && (!best || h.t * REACH < best.d)) best = { at: h.at, d: h.t * REACH };
      // Close alongside a road but not pointing at it: bend in to meet it (scored behind any road straight ahead).
      const dd = lineDist(p, [a, b]);
      if (dd < 32) {
        const dx = b[0] - a[0], dy = b[1] - a[1];
        const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
        const score = dd < 4 ? 0 : dd + 60;
        if (!best || score < best.d) best = { at: [a[0] + t * dx, a[1] + t * dy], d: score };
      }
    };
    for (const s of grid.near(p, REACH)) tryHit(s.a, s.b);
    for (const s of localGrid.near(p, REACH)) if (s.item !== idx) tryHit(s.a, s.b);
    if (!best) return false;
    const at = (best as { at: V }).at;
    if (end === 0) r.pts.unshift(at); else r.pts.push(at);
    return true;
  };
  const kept: Omit<Road, 'id'>[] = [];
  pending.forEach((r, i) => {
    const a = snapEnd(r, i, 0), b = snapEnd(r, i, 1);
    const len = r.pts.reduce((n, p, k) => (k ? n + dist(r.pts[k - 1], p) : 0), 0);
    if (a && b) kept.push({ ...r, culDeSac: false });
    else if ((a || b) && len > 30) {
      if (!a) r.pts.reverse(); // the joined end first, the turning head last
      kept.push({ ...r, culDeSac: true });
    }
  });
  for (const r of kept) addRoad(r);

  // Mini-roundabouts where two secondaries meet.
  for (const a of roads.filter((r) => r.cls === 'secondary')) for (const b of roads.filter((r) => r.cls === 'secondary' && r.id > a.id)) {
    for (let i = 0; i < a.pts.length - 1; i++) for (let j = 0; j < b.pts.length - 1; j++) {
      const h = cross(a.pts[i], a.pts[i + 1], b.pts[j], b.pts[j + 1]);
      if (h && !roundabouts.some((rb) => dist(rb.at, h.at) < 80)) roundabouts.push({ at: h.at, r: 7, mini: true });
    }
  }
  // Secondary ends that meet nothing join the nearest road.
  for (const r of roads.filter((x) => x.cls === 'secondary' && !x.ring)) {
    for (const end of [0, 1] as const) {
      const p = end ? r.pts[r.pts.length - 1] : r.pts[0];
      if (p[0] < 0 || p[0] > W || p[1] < 0 || p[1] > H) continue;
      const others = grid.near(p, 60).filter((s) => s.item !== r);
      if (others.some((s) => lineDist(p, [s.a, s.b]) < 3)) continue;
      let best: V | null = null, bd = 60;
      for (const s of others) {
        const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1];
        const t = Math.max(0, Math.min(1, ((p[0] - s.a[0]) * dx + (p[1] - s.a[1]) * dy) / (dx * dx + dy * dy || 1)));
        const q: V = [s.a[0] + t * dx, s.a[1] + t * dy];
        if (dist(p, q) < bd) { bd = dist(p, q); best = q; }
      }
      if (best) { if (end) r.pts.push(best); else r.pts.unshift(best); }
    }
  }

  // ---- what's left that doesn't reach the main network goes (a fragment is worse than a gap)
  let connected = roads;
  for (let pass = 0; pass < 4; pass++) {
    const graph = buildGraph({ roads: connected });
    const main = graph.mainComponent;
    const keep = new Set(graph.edges.filter((e) => main.has(e.a)).map((e) => e.road));
    // A street left hanging when something it met was taken away: a close if its other end still joins, else it goes.
    const deg = new Map<number, number>(graph.nodes.map((n) => [n.id, n.degree]));
    const endNode = (r: Road, end: 0 | 1) => {
      const at = end ? r.pts[r.pts.length - 1] : r.pts[0];
      const n = graph.nodes.find((x) => Math.abs(x.at[0] - at[0]) < 2.6 && Math.abs(x.at[1] - at[1]) < 2.6);
      return n ? deg.get(n.id) ?? 0 : 0;
    };
    const atEdge = (p: V) => p[0] < 6 || p[1] < 6 || p[0] > W - 6 || p[1] > H - 6;
    let changed = false;
    connected = connected.filter((r) => {
      if (!keep.has(r.id)) { changed = true; return false; }
      if (r.ring || r.cls === 'primary' || r.cls === 'secondary') return true;
      const a = endNode(r, 0) > 1 || atEdge(r.pts[0]), b = endNode(r, 1) > 1 || atEdge(r.pts[r.pts.length - 1]);
      if (a && b) return true;
      if (!a && !b) { changed = true; return false; }
      if (!a) { r.pts.reverse(); changed = true; }
      if (!r.culDeSac) { r.culDeSac = true; changed = true; }
      return true;
    });
    if (!changed) break;
  }

  // ---- bridges: where a road runs over the river
  const bridges: Bridge[] = [];
  for (const r of connected) {
    const over = r.pts.map((p) => inWater(p, 2));
    let i = 0;
    while (i < r.pts.length) {
      if (!over[i]) { i++; continue; }
      const s = Math.max(0, i - 1); while (i < r.pts.length && over[i]) i++;
      bridges.push({ road: r.id, a: r.pts[s], b: r.pts[Math.min(r.pts.length - 1, i)], cls: r.cls });
    }
  }

  // ---- buildings along the streets, in each district's own kind
  const buildings: Building[] = [];
  const carParks: V[][] = [];
  const roadGrid = new SegGrid<Road>(40);
  for (const r of connected) roadGrid.addLine(r.pts, r);
  const placed = new SegGrid<number>(30);
  const clear = (poly: V[]): boolean => {
    for (const p of poly) {
      if (inWater(p, 3) || inPark(p) || p[0] < 4 || p[1] < 4 || p[0] > W - 4 || p[1] > H - 4) return false;
      for (const s of roadGrid.near(p, 30)) if (lineDist(p, [s.a, s.b]) < ROAD_WIDTH[s.item.cls] / 2 + 2.5) return false;
    }
    // Edges of the footprint mustn't cross a road either.
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      for (const s of roadGrid.near(a, 40)) if (cross(a, b, s.a, s.b)) return false;
      for (const s of placed.near(a, 30)) if (cross(a, b, s.a, s.b)) return false;
    }
    const mid = mul(poly.reduce((n, p) => add(n, p), [0, 0] as V), 1 / poly.length);
    for (const s of placed.near(mid, 30)) if (inPoly(s.a, poly)) return false;
    return true;
  };
  const rect = (at: V, dir: V, w: number, dep: number): V[] => {
    const n = perp(dir);
    return [add(add(at, mul(dir, -w / 2)), mul(n, -dep / 2)), add(add(at, mul(dir, w / 2)), mul(n, -dep / 2)), add(add(at, mul(dir, w / 2)), mul(n, dep / 2)), add(add(at, mul(dir, -w / 2)), mul(n, dep / 2))];
  };
  const put = (poly: V[], kind: Building['kind']) => {
    if (!clear(poly)) return false;
    buildings.push({ pts: poly.map((p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10] as V), kind });
    for (let i = 0; i < poly.length; i++) placed.add(poly[i], poly[(i + 1) % poly.length], buildings.length);
    return true;
  };
  for (const r of connected) {
    if (r.ring) continue;
    const d = districtAt(r.pts[Math.floor(r.pts.length / 2)]);
    const ch = d?.character ?? 'semi';
    const half = ROAD_WIDTH[r.cls] / 2;
    const fine = resample(r.pts, 2);
    const spec: Record<Character, { gap: number; w: [number, number]; dep: [number, number]; set: number; kind: Building['kind']; skip: number }> = {
      terrace: { gap: 6.2, w: [6, 6.2], dep: [10, 11], set: 3, kind: 'terrace', skip: 0.02 },
      centre: { gap: 10, w: [8, 12], dep: [7, 10], set: 3, kind: 'shop', skip: 0.05 },
      semi: { gap: 17, w: [13, 14], dep: [9, 10], set: 7, kind: 'house', skip: 0.06 },
      villa: { gap: 30, w: [14, 18], dep: [12, 15], set: 14, kind: 'house', skip: 0.15 },
      council: { gap: 34, w: [24, 34], dep: [9, 11], set: 8, kind: 'flats', skip: 0.25 },
      industrial: { gap: 70, w: [40, 70], dep: [30, 50], set: 14, kind: 'shed', skip: 0.2 },
      docks: { gap: 60, w: [40, 56], dep: [20, 28], set: 8, kind: 'shed', skip: 0.15 },
      derelict: { gap: 66, w: [36, 60], dep: [24, 44], set: 12, kind: 'ruin', skip: 0.35 },
      retail: { gap: 90, w: [50, 80], dep: [36, 50], set: 30, kind: 'box', skip: 0.25 },
    };
    const sp = spec[ch];
    if (r.cls === 'primary' && ch !== 'centre' && ch !== 'retail') continue; // main roads run between, not through, frontages
    for (const side of [-1, 1]) {
      let walked = sp.gap * rnd();
      for (let i = 1; i < fine.length; i++) {
        walked += dist(fine[i - 1], fine[i]);
        if (walked < sp.gap) continue;
        walked = 0;
        if (rnd() < sp.skip) continue;
        const dir = norm(sub(fine[Math.min(fine.length - 1, i + 1)], fine[Math.max(0, i - 1)]));
        const w = sp.w[0] + rnd() * (sp.w[1] - sp.w[0]), dep = sp.dep[0] + rnd() * (sp.dep[1] - sp.dep[0]);
        const at = add(fine[i], mul(perp(dir), side * (half + sp.set + dep / 2)));
        if (put(rect(at, dir, w, dep), sp.kind) && ch === 'retail' && rnd() < 0.8) {
          // A car park in front of the shed.
          const cp = rect(add(fine[i], mul(perp(dir), side * (half + 4 + sp.set / 2))), dir, w * 0.9, sp.set - 6);
          if (cp.every((p) => !inWater(p) && !inPark(p))) carParks.push(cp);
        }
      }
    }
  }
  // Tower blocks on the council estates, a church or two and a school in the gaps.
  for (const d of districts.filter((x) => x.character === 'council')) {
    for (let k = 0; k < 40; k++) {
      const b = box(d.poly);
      const at: V = [b.x0 + rnd() * (b.x1 - b.x0), b.y0 + rnd() * (b.y1 - b.y0)];
      if (inPoly(at, d.poly)) put(rect(at, norm([rnd() - 0.5, rnd() - 0.5]), 18, 18), 'tower');
    }
  }
  for (const d of districts) {
    for (let k = 0; k < 6; k++) {
      const b = box(d.poly);
      const at: V = [b.x0 + rnd() * (b.x1 - b.x0), b.y0 + rnd() * (b.y1 - b.y0)];
      if (inPoly(at, d.poly)) put(rect(at, norm([rnd() - 0.5, rnd() - 0.5]), 30, 20), 'civic');
    }
  }

  return { w: W, h: H, river, riverPoly, basins, parks, rail, roads: connected, roundabouts, bridges, buildings, carParks, districts };
}

// --------------------------------------------------------------------------------------------- graph
export interface GraphNode { id: number; at: V; degree: number }
export interface GraphEdge { a: number; b: number; road: number; len: number }
export interface Graph { nodes: GraphNode[]; edges: GraphEdge[]; mainComponent: Set<number>; components: number }

/** Roads split where they meet or cross, as nodes and edges; points within 2.5 are one node. */
export function buildGraph(net: Pick<Network, 'roads'>): Graph {
  const SNAP = 2.5;
  const nodes: GraphNode[] = [];
  const nodeGrid = new Map<string, number[]>();
  const nodeAt = (p: V): number => {
    const kx = Math.floor(p[0] / 10), ky = Math.floor(p[1] / 10);
    for (let x = kx - 1; x <= kx + 1; x++) for (let y = ky - 1; y <= ky + 1; y++)
      for (const id of nodeGrid.get(`${x},${y}`) ?? []) if (dist(nodes[id].at, p) < SNAP) return id;
    const id = nodes.length; nodes.push({ id, at: p, degree: 0 });
    const k = `${kx},${ky}`; nodeGrid.set(k, [...(nodeGrid.get(k) ?? []), id]);
    return id;
  };
  // Where each road is cut: its own vertices at crossings and touches with any other road.
  const grid = new SegGrid<{ road: Road; i: number }>(40);
  for (const r of net.roads) for (let i = 0; i < r.pts.length - 1; i++) grid.add(r.pts[i], r.pts[i + 1], { road: r, i });
  const cuts = new Map<number, { i: number; t: number; at: V }[]>();
  const cut = (r: Road, i: number, t: number, at: V) => { const l = cuts.get(r.id) ?? []; l.push({ i, t, at }); cuts.set(r.id, l); };
  for (const r of net.roads) {
    for (let i = 0; i < r.pts.length - 1; i++) {
      const a = r.pts[i], b = r.pts[i + 1];
      for (const s of grid.near(a, Math.max(40, dist(a, b)))) {
        if (s.item.road === r) continue;
        const h = cross(a, b, s.a, s.b);
        if (h) cut(r, i, h.t, h.at);
      }
      // An end touching another road's middle (a T-junction).
      for (const end of [0, r.pts.length - 1]) {
        const p = r.pts[end];
        for (const s of grid.near(p, 6)) {
          if (s.item.road === r) continue;
          if (lineDist(p, [s.a, s.b]) < SNAP) {
            const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1];
            const t = Math.max(0, Math.min(1, ((p[0] - s.a[0]) * dx + (p[1] - s.a[1]) * dy) / (dx * dx + dy * dy || 1)));
            cut(s.item.road, s.item.i, t, p);
          }
        }
      }
    }
  }
  const edges: GraphEdge[] = [];
  for (const r of net.roads) {
    const cs = (cuts.get(r.id) ?? []).sort((x, y) => x.i - y.i || x.t - y.t);
    let prev = nodeAt(r.pts[0]);
    let prevAt = r.pts[0];
    let len = 0;
    let k = 0;
    for (let i = 0; i < r.pts.length - 1; i++) {
      let from = r.pts[i];
      while (k < cs.length && cs[k].i === i) {
        len += dist(from, cs[k].at);
        const n = nodeAt(cs[k].at);
        if (n !== prev && len > 0.01) { edges.push({ a: prev, b: n, road: r.id, len }); }
        prev = n; prevAt = cs[k].at; from = cs[k].at; len = 0; k++;
      }
      len += dist(from, r.pts[i + 1]);
    }
    const last = nodeAt(r.pts[r.pts.length - 1]);
    if (last !== prev) edges.push({ a: prev, b: last, road: r.id, len });
    void prevAt;
  }
  for (const e of edges) { nodes[e.a].degree++; nodes[e.b].degree++; }
  // Components.
  const parent = nodes.map((n) => n.id);
  const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  for (const e of edges) parent[find(e.a)] = find(e.b);
  const size = new Map<number, number>();
  for (const n of nodes) size.set(find(n.id), (size.get(find(n.id)) ?? 0) + 1);
  let biggest = -1, bs = -1;
  for (const [root, s] of size) if (s > bs) { bs = s; biggest = root; }
  const mainComponent = new Set(nodes.filter((n) => find(n.id) === biggest).map((n) => n.id));
  return { nodes, edges, mainComponent, components: size.size };
}

/** Where the town's places go: the middle of a district, nudged onto a nearby street. */
export function districtCentre(net: Network, name: string): V | null {
  return net.districts.find((d) => d.name === name)?.at ?? null;
}

