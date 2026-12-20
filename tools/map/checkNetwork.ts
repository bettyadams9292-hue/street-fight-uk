/**
 * Checks Brack's road network (src/map/network/brack.ts) and prints what it finds. Run: npx tsx tools/map/checkNetwork.ts
 * The same checks are in tests/brackNetwork.test.ts.
 */
import { buildBrack, buildGraph, ROAD_WIDTH } from '../../src/map/network/brack';
import { cross, dist, lineDist, SegGrid, type V } from '../../src/map/network/geometry';

export function checkNetwork(net = buildBrack()) {
  const g = buildGraph(net);
  const problems: string[] = [];
  if (g.components !== 1) problems.push(`${g.components} separate road networks (should be 1)`);
  // Dead ends: only cul-de-sacs, the edge of the sheet, or a road's own turning head.
  const culEnds = new Set<string>();
  for (const r of net.roads) if (r.culDeSac) { const e = r.pts[r.pts.length - 1]; culEnds.add(`${Math.round(e[0])},${Math.round(e[1])}`); }
  const atEdge = (p: V) => p[0] < 6 || p[1] < 6 || p[0] > net.w - 6 || p[1] > net.h - 6;
  let stray = 0;
  for (const n of g.nodes) if (n.degree === 1 && !atEdge(n.at) && ![...culEnds].some((k) => { const [x, y] = k.split(',').map(Number); return dist([x, y], n.at) < 3; })) stray++;
  if (stray) problems.push(`${stray} roads stop dead for no reason`);
  // Roundabouts: every entry meets the ring.
  for (const rb of net.roundabouts.filter((r) => !r.mini)) {
    const entries = net.roads.filter((r) => !r.ring && [r.pts[0], r.pts[r.pts.length - 1]].some((p) => Math.abs(dist(p, rb.at) - rb.r) < 3));
    if (entries.length < 3) problems.push(`roundabout ${rb.name} has ${entries.length} entries`);
  }
  // No giant ring road: no non-roundabout road loops back on itself round a big area.
  for (const r of net.roads) if (!r.ring && dist(r.pts[0], r.pts[r.pts.length - 1]) < 5 && r.pts.length > 40) problems.push(`road ${r.name ?? r.id} is a closed loop`);
  // Buildings clear of roads.
  const rg = new SegGrid<number>(40);
  for (const r of net.roads) rg.addLine(r.pts, ROAD_WIDTH[r.cls]);
  let onRoad = 0;
  for (const b of net.buildings) {
    let bad = false;
    for (const p of b.pts) for (const s of rg.near(p, 20)) if (lineDist(p, [s.a, s.b]) < s.item / 2) bad = true;
    for (let i = 0; i < b.pts.length && !bad; i++) for (const s of rg.near(b.pts[i], 40)) if (cross(b.pts[i], b.pts[(i + 1) % b.pts.length], s.a, s.b)) bad = true;
    if (bad) onRoad++;
  }
  if (onRoad) problems.push(`${onRoad} buildings sit on a road`);
  // Grid sameness: share of local road segments within 2 degrees of the commonest heading.
  const heads = new Map<number, number>();
  let segs = 0;
  for (const r of net.roads.filter((x) => x.cls === 'residential')) for (let i = 0; i < r.pts.length - 1; i++) {
    const a = Math.round(((Math.atan2(r.pts[i + 1][1] - r.pts[i][1], r.pts[i + 1][0] - r.pts[i][0]) * 180) / Math.PI + 180) % 180 / 2);
    heads.set(a, (heads.get(a) ?? 0) + 1); segs++;
  }
  const top = Math.max(...heads.values()) / segs;
  if (top > 0.2) problems.push(`${Math.round(top * 100)}% of residential streets run the same way (a grid)`);
  return {
    problems,
    stats: {
      roads: net.roads.length, nodes: g.nodes.length, edges: g.edges.length, components: g.components,
      junctions: g.nodes.filter((n) => n.degree >= 3).length, deadEnds: g.nodes.filter((n) => n.degree === 1).length,
      culDeSacs: net.roads.filter((r) => r.culDeSac).length, roundabouts: net.roundabouts.filter((r) => !r.mini).length,
      mini: net.roundabouts.filter((r) => r.mini).length, bridges: net.bridges.length, buildings: net.buildings.length,
      oneWay: net.roads.filter((r) => r.oneWay).length, sameHeading: Math.round(top * 100) + '%',
    },
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const t = Date.now();
  const r = checkNetwork();
  console.log(JSON.stringify(r.stats), `${Date.now() - t} ms`);
  console.log(r.problems.length ? r.problems.join('\n') : 'all checks pass');
}
