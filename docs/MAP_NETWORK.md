# Brack's road network

`src/map/network/brack.ts` builds the town from above as data, the same town every time (one seed). Nothing in it uses three.js, so the game, the website, tools and tests can all build it.

## What it builds

- **The river and the water:** the River Brack (a varying width with natural bends), three basins at Canal Docks, and ponds in the big parks.
- **Main roads** (`MAINS`), placed by hand as an engineer would place them:
  - seven primaries;
  - fourteen secondaries;
  - nine full roundabouts (`RB`) where they meet, each a ring that the roads end on;
  - mini-roundabouts where two secondaries cross;
  - four road bridges, plus the embankments along both banks.
- **Districts:** each the area nearest its middle on its own bank of the river, with a character that decides how its streets are laid:
  - `terrace`: long parallel Victorian streets with cross streets, some staggered;
  - `centre`: a tight, skewed web of old streets, broken into pieces so junctions stagger, with some one-way streets;
  - `semi`: 1930s crescents;
  - `villa`: the same pattern, more spread out;
  - `council`: 1960s winding spines with closes off them;
  - `industrial`, `retail`, `docks` and `derelict`: big blocks with service roads.
- **Joining up:** every street end is joined to the road it points at (within 110), made a cul-de-sac with a turning head, or cut back. Anything that doesn't reach the main network is dropped.
- **Buildings:** placed along each street by the district's kind: terraces, shops, semis, villas, flats, tower blocks, sheds, retail boxes with car parks, and derelict buildings. None of them sits on a road, in the water or in a park.

`buildGraph` turns the roads into nodes (junctions, roundabout entries, ends) and edges, split wherever roads meet or cross.

## Checks

Run `npx tsx tools/map/checkNetwork.ts`. The same checks are in `tests/brackNetwork.test.ts`. They check that:

- it's one connected network;
- no road stops dead except a cul-de-sac or the edge of the map;
- every roundabout has at least three roads meeting its ring;
- no closed loop of road stands in for a ring road;
- no building touches a road;
- no more than 20% of residential street segments run the same way (no grid).

On 20 Dec 2026 the run gave:

- 594 roads, 1,411 nodes and 2,066 edges, in one component;
- 1,069 junctions, 306 cul-de-sacs and 59 one-way streets;
- 9 roundabouts and 3 mini-roundabouts;
- 7 bridge spans;
- 4,096 buildings;
- 5% of residential streets sharing a heading.

## Where it's used

- **The website's Town page** (`/town`): `npx tsx website/scripts/make-brack.ts` turns it into drawn layers in `website/static/data/brack.json`, after running the checks. Rerun it after changing the network.

## Next: the game's own Maps

The phone's Maps (`src/map/worldMap.ts`) still draws the old layout. Moving it over means:

1. giving each street the game plays (`AreaId`) its own route through the network (`LAYOUT[id].pts`);
2. putting places on the network's buildings (`placePoint`);
3. measuring cab miles along the graph instead of in a straight line;
4. checking `tests/clockScale.test.ts`, `stage9.test.ts`, `mapOverhaul.test.ts`, `travel.test.ts` and `streetGraph.test.ts`.

Walking stays the one long street, and the map shows where it runs. This needs a session that can install packages and run `npm test`.
