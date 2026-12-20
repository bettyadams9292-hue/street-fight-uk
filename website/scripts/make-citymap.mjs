/**
 * Draws Brack as a real city map for the Town page (static/data/brack-map.json): each district a borough with
 * its own street grid, the River Brack and the canal, parks, the railway, a ring road and main roads with bridges.
 * The game walks the town as one long street; this is how the town looks from above. Places come from the game's
 * own map (static/data/map.json, from scripts/make-map.ts). Run: node scripts/make-citymap.mjs (from website/).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let Delaunay;
try { ({ Delaunay } = require('d3-delaunay')); } catch { ({ Delaunay } = require('/opt/npm-tools/node_modules/d3-delaunay')); }

const W = 2400, H = 1500;
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const r1 = (n) => Math.round(n * 10) / 10;

// ---- the land: a soft convex outline
const land = [[0, 0], [W, 0], [W, H], [0, H]];

// ---- districts: where each sits in town (x, y, street grid angle in degrees)
const D = {
  'Kirkgate': [330, 420, 8], 'Leisure Park': [560, 330, -12], 'Hollins': [800, 270, 20], 'Home Estate': [970, 330, -6],
  'High Street': [1220, 560, 14], 'Back Alleys': [1360, 380, 32], 'Industrial Quarter': [1590, 300, 3], 'Trading Estate': [1860, 380, -18],
  'Old Market': [1960, 640, 24], 'The Subway': [1700, 600, -30], 'City Centre': [1420, 610, 0], 'Canal Docks': [1500, 820, 40],
  'Kingsway': [1050, 760, -22], 'Riverside Centre': [760, 700, 10], 'Multi-storey': [470, 760, -4], 'Neon Mile': [560, 1060, 18],
  'Abandoned Factory': [880, 1130, -8], 'Deep Line': [1180, 1100, 28], 'The Pit': [1420, 1180, 2], 'Dunc’s Territory': [1700, 1120, -14],
  'Hale House': [1980, 1000, 12],
};
const names = Object.keys(D);
const pts = names.map((n) => D[n].slice(0, 2));

// ---- the river: a broad Thames-like curve through the middle, west to east
const riverCtl = [[-40, 930], [260, 900], [520, 900], [700, 880], [900, 920], [1120, 980], [1300, 960], [1460, 900], [1640, 860], [1900, 860], [2160, 900], [2440, 880]];
function catmull(c, steps = 14) {
  const out = [];
  for (let i = 0; i < c.length - 1; i++) {
    const p0 = c[Math.max(0, i - 1)], p1 = c[i], p2 = c[i + 1], p3 = c[Math.min(c.length - 1, i + 2)];
    for (let s = 0; s < steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)));
    }
  }
  out.push(c[c.length - 1]);
  return out;
}
const river = catmull(riverCtl);
const RIVER_W = 64;
const canal = catmull([[1640, -20], [1660, 160], [1620, 380], [1560, 560], [1540, 700], [1560, 880]]);
const distTo = (p, line) => { let best = 1e9; for (let i = 0; i < line.length - 1; i++) best = Math.min(best, segDist(p, line[i], line[i + 1])); return best; };
function segDist(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1]; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); }

// ---- parks: soft blobs
const parkDefs = [['Kirkgate Park', 250, 300, 110, 70], ['Victoria Park', 620, 470, 130, 80], ['Hollins Rec', 860, 170, 70, 45], ['Riverside Gardens', 850, 840, 90, 34], ['Brack Common', 1300, 1290, 120, 70], ['Hale Park', 2080, 1120, 100, 80], ['St Mary’s Green', 1480, 470, 45, 32]];
const parks = parkDefs.map(([name, cx, cy, rx, ry]) => {
  const poly = []; const ph = rnd() * 6;
  for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; const k = 1 + 0.12 * Math.sin(a * 3 + ph) + 0.06 * Math.cos(a * 5 + ph); poly.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]); }
  return { name, poly, at: [cx, cy] };
});
const inPoly = (p, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c; } return c; };
const inPark = (p) => parks.some((pk) => inPoly(p, pk.poly));

// ---- district cells: Voronoi, clipped to the land
const vor = Delaunay.from(pts).voronoi([0, 0, W, H]);
function clip(subject, clipPoly) { // Sutherland–Hodgman, clip polygon convex and clockwise or not
  let out = subject;
  const area = clipPoly.reduce((s, p, i) => { const q = clipPoly[(i + 1) % clipPoly.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  const inside = (p, a, b) => ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) * Math.sign(area) >= 0;
  for (let i = 0; i < clipPoly.length; i++) {
    const a = clipPoly[i], b = clipPoly[(i + 1) % clipPoly.length]; const input = out; out = [];
    for (let j = 0; j < input.length; j++) {
      const p = input[j], q = input[(j + 1) % input.length];
      const pin = inside(p, a, b), qin = inside(q, a, b);
      if (pin) out.push(p);
      if (pin !== qin) { const x1 = p[0], y1 = p[1], x2 = q[0], y2 = q[1], x3 = a[0], y3 = a[1], x4 = b[0], y4 = b[1]; const den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4); const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / den; out.push([x1 + t * (x2 - x1), y1 + t * (y2 - y1)]); }
    }
    if (!out.length) break;
  }
  return out;
}
const cells = names.map((n, i) => clip(vor.cellPolygon(i).slice(0, -1), land));

// ---- streets: each district its own grid, at its own angle, with gaps so blocks vary
const minor = [];
const STEP = 30;
names.forEach((n, i) => {
  const [cx, cy, deg] = D[n]; const a = (deg * Math.PI) / 180; const ca = Math.cos(a), sa = Math.sin(a);
  const cell = cells[i];
  const node = (u, v) => { const jx = (rnd() - 0.5) * 10, jy = (rnd() - 0.5) * 10; return [cx + (u * ca - v * sa) * STEP + jx, cy + (u * sa + v * ca) * STEP + jy]; };
  const R = 30; const grid = {};
  for (let u = -R; u <= R; u++) for (let v = -R; v <= R; v++) grid[u + ',' + v] = node(u, v);
  const ok = (p) => inPoly(p, cell) && distTo(p, river) > RIVER_W / 2 + 10 && distTo(p, canal) > 14 && !inPark(p);
  for (let u = -R; u <= R; u++) for (let v = -R; v <= R; v++) {
    const p = grid[u + ',' + v];
    for (const [du, dv, keep] of [[1, 0, 0.93], [0, 1, 0.8]]) {
      const q = grid[(u + du) + ',' + (v + dv)]; if (!q) continue;
      if (rnd() > keep) continue;
      const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      if (ok(p) && ok(q) && ok(m)) minor.push([p, q]);
    }
  }
});

// ---- main roads: a ring road, roads out of the middle, the embankment, and the A-roads east
const centre = [1300, 720];
const ring = []; for (let i = 0; i <= 72; i++) { const a = (i / 72) * Math.PI * 2; ring.push([centre[0] + Math.cos(a) * 560 * (1 + 0.06 * Math.sin(a * 3)), centre[1] + Math.sin(a) * 380 * (1 + 0.08 * Math.cos(a * 2))]); }
const road = (name, ctl, kind = 'main') => ({ name, kind, pts: catmull(ctl, 10) });
const mains = [
  { name: 'Ring Road', kind: 'ring', pts: ring },
  road('Brack Road', [[120, 640], [420, 600], [760, 560], [1060, 560], [1300, 620], [1560, 640], [1900, 620], [2300, 560]], 'a'),
  road('Kingsway', [[1000, 120], [1060, 360], [1100, 560], [1080, 760], [1000, 1000], [920, 1250], [880, 1420]], 'a'),
  road('Canal Road', [[1700, 140], [1650, 380], [1580, 600], [1520, 860], [1460, 1100], [1420, 1400]]),
  road('Hale Road', [[1080, 760], [1300, 760], [1560, 900], [1800, 1000], [2060, 1040], [2440, 1080]]),
  road('Neon Mile', [[-40, 1040], [300, 1060], [560, 1060], [760, 1080], [960, 1120], [1180, 1110], [1460, 1100]]),
  road('Market Street', [[1420, 610], [1700, 600], [1960, 640], [2200, 720], [2440, 760]]),
  road('Leisure Way', [[-40, 420], [240, 380], [560, 330], [800, 270], [1010, 300], [1062, 380]]),
  road('Pryce Way', [[600, 1500], [700, 1260], [760, 1080], [760, 900], [760, 700], [700, 480], [560, 330], [480, -40]]),
  road('Northgate Road', [[1860, -40], [1860, 380], [1960, 640], [1980, 1000], [2000, 1540]]),
  road('Embankment', river.filter((_, i) => i % 3 === 0).map(([x, y]) => [x, y - RIVER_W / 2 - 16]).filter(([x]) => x > 200 && x < 2200), 'side'),
];
const rail = catmull([[-20, 500], [400, 520], [800, 470], [1200, 430], [1600, 470], [2000, 520], [2420, 470]], 10);
const stations = [['Kirkgate', 330, 516], ['Brack Central', 1260, 438], ['Market Square', 1430, 455], ['Old Market', 2000, 520]];

// ---- Metro: dashed line under the town
const metroLine = catmull([[1010, 360], [1180, 520], [1420, 610], [1500, 820], [1050, 760], [760, 700], [560, 1060], [1180, 1100]], 10);
const metroStops = [['Tanner Road', 1010, 360], ['High Street', 1180, 520], ['Market Square', 1420, 610], ['Canal Docks', 1500, 820], ['Riverside', 760, 700], ['Neon Mile', 560, 1060], ['Deep Line', 1180, 1100]];

// ---- places from the game, laid out round their district's middle
const game = JSON.parse(readFileSync(new URL('../static/data/map.json', import.meta.url), 'utf8'));
const places = [];
const used = [];
for (const p of game.places) {
  if (!D[p.district]) continue;
  const [cx, cy] = D[p.district]; const cell = cells[names.indexOf(p.district)];
  let at = null;
  for (let k = 1; k < 400 && !at; k++) {
    const a = k * 2.39996, rr = 22 + 9 * Math.sqrt(k);
    const q = [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8];
    if (inPoly(q, cell) && distTo(q, river) > RIVER_W / 2 + 14 && !inPark(q) && used.every((u) => Math.hypot(u[0] - q[0], u[1] - q[1]) > 34)) at = q;
  }
  if (!at) continue;
  used.push(at);
  places.push({ name: p.name, district: p.district, kind: p.kind, street: p.street, blurb: p.blurb, activities: p.activities, at: at.map(r1) });
}

const path = (pts, close = false) => 'M' + pts.map((p) => `${r1(p[0])} ${r1(p[1])}`).join('L') + (close ? 'Z' : '');
const out = {
  w: W, h: H,
  land: path(land, true),
  districts: names.map((n, i) => ({ name: n, d: path(cells[i], true), at: [r1(D[n][0]), r1(D[n][1])] })),
  river: path(river), riverW: RIVER_W, canal: path(canal),
  parks: parks.map((p) => ({ name: p.name, d: path(p.poly, true), at: p.at })),
  minor: minor.map(([a, b]) => `M${r1(a[0])} ${r1(a[1])}L${r1(b[0])} ${r1(b[1])}`).join(''),
  mains: mains.map((m) => ({ name: m.name, kind: m.kind, d: path(m.pts) })),
  rail: path(rail), stations,
  metro: path(metroLine), metroStops,
  towns: [['Saltmere', 2330, 520], ['Ashby Moor', 2350, 1060], ['Northgate', 2200, 200], ['Kingsbarrow', 120, 640], ['Ironbridge', 880, 1460], ['Crown Heights', 1420, 1460]],
  places,
};
writeFileSync(new URL('../static/data/brack-map.json', import.meta.url), JSON.stringify(out));
console.log(`city map: ${names.length} districts, ${minor.length} street segments, ${places.length} places, ${(JSON.stringify(out).length / 1024).toFixed(0)} KB`);
