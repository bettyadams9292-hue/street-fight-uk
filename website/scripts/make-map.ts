/**
 * Dumps the game's own city map (src/map/worldMap.ts) to static/data/map.json for the site's Town page:
 * every street you play, the river, canal, parks, railway and back streets, the districts and each place's blurb.
 * Run from the repo root after the game's map changes:  npx tsx website/scripts/make-map.ts
 */
import { writeFileSync } from 'node:fs';
import { FEATURES, MAP_H, MAP_W, districtBorders, places, roads } from '../../src/map/worldMap';

const r = (n: number) => Math.round(n);
// The site is for every age: the basement business stays in the game, off the website.
const HIDE = new Set(['B&THC Hydroponics']);
const tidy = (t: string) => t.replace(' B&THC,', '').replace('Top floor is where deals happen.', 'The roof has the best view in town.');
const pts = (l: { x: number; y: number }[]) => l.map((p) => [r(p.x), r(p.y)]);
const rs = roads();
const by = new Map<string, { name: string; roads: number[][][]; areas: string[] }>();
for (const road of rs) {
  const d = by.get(road.district) ?? { name: road.district, roads: [], areas: [] };
  d.roads.push(pts(road.pts)); d.areas.push(road.id); by.set(road.district, d);
}
const out = {
  w: MAP_W, h: MAP_H,
  roads: rs.map((x) => ({ id: x.id, name: x.name, district: x.district, tint: x.tint, road: x.road, pts: pts(x.pts) })),
  districts: [...by.values()],
  borders: districtBorders().map((b) => ({ at: [r(b.at.x), r(b.at.y)], from: b.from, to: b.to })),
  places: places().filter((p) => !HIDE.has(p.name)).map((p) => ({ id: p.id, name: p.name, district: p.district, kind: p.kind, street: p.street, at: [r(p.at.x), r(p.at.y)], blurb: tidy(p.blurb), activities: p.activities, people: p.people })),
  water: FEATURES.water.map(pts), parks: FEATURES.parks.map(pts), rail: FEATURES.rail.map(pts),
  links: FEATURES.links.map(pts), arterial: FEATURES.arterial.map(pts), minor: FEATURES.minor.map(pts),
  labels: FEATURES.labels.map((l) => ({ text: l.text, at: [r(l.at.x), r(l.at.y)], ang: Math.round(l.ang * 100) / 100, kind: l.kind })),
};
writeFileSync(new URL('../static/data/map.json', import.meta.url), JSON.stringify(out));
console.log(`map: ${out.roads.length} roads, ${out.districts.length} districts, ${out.places.length} places`);
