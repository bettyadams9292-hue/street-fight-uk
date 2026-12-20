import { describe, expect, it } from 'vitest';
import { buildBrack, buildGraph } from '../src/map/network/brack';
import { checkNetwork } from '../tools/map/checkNetwork';

// Brack's road network (src/map/network/brack.ts): one connected town, laid out like a real one.
describe('Brack road network', () => {
  const net = buildBrack();
  const report = checkNetwork(net);

  it('passes every check: connected, no roads stopping dead, roundabouts joined, no buildings on roads, no grid', () => {
    expect(report.problems).toEqual([]);
  });
  it('is one network', () => {
    expect(buildGraph(net).components).toBe(1);
  });
  it('has the town’s bones: roundabouts, bridges over the river, closes, one-way streets', () => {
    expect(report.stats.roundabouts).toBeGreaterThanOrEqual(8);
    expect(report.stats.bridges).toBeGreaterThanOrEqual(4);
    expect(report.stats.culDeSacs).toBeGreaterThan(50);
    expect(report.stats.oneWay).toBeGreaterThan(10);
  });
  it('is the same town every time', () => {
    const again = buildBrack();
    expect(again.roads.length).toBe(net.roads.length);
    expect(again.buildings.length).toBe(net.buildings.length);
    expect(again.roads[again.roads.length - 1].pts).toEqual(net.roads[net.roads.length - 1].pts);
  });
  it('keeps every district the game has', () => {
    for (const d of ['Kirkgate', 'Leisure Park', 'Home Estate', 'Industrial Quarter', 'Trading Estate', 'High Street', 'Old Market', 'Riverside Centre', 'Canal Docks', 'Neon Mile', 'Abandoned Factory', 'The Pit', 'Hale House', 'Hollins', 'Back Alleys', 'City Centre', 'Kingsway', 'Multi-storey', 'Deep Line', 'The Subway', 'Dunc’s Territory'])
      expect(net.districts.some((x) => x.name === d)).toBe(true);
    for (const p of ['Victoria Park', 'Brack Common', 'Hale Park']) expect(net.parks.some((x) => x.name === p)).toBe(true);
  });
});
