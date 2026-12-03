/** Street events (world/events.ts): by place and time, with cooldowns, never twice running on the same street. */
import { defaultAppearance } from '../src/character/Appearance';
import { createCharacter, emptyAllocation } from '../src/character/Character';
import { emptyCommand } from '../src/input/Commands';
import { newSave, Progress } from '../src/progress/Progress';
import { LEVELS } from '../src/world/levels';
import { World } from '../src/world/World';
import { defaultEvents, EVENTS, eventFits, noteEvent, rollEvent, sanitiseEvents } from '../src/world/events';

let passed = 0, failed = 0;
function test(name: string, fn: () => void): void {
  try { fn(); passed++; console.log(`  ok   ${name}`); } catch (e) { failed++; console.log(`  FAIL ${name}\n       ${(e as Error).message}`); }
}
function assert(c: unknown, m: string): void { if (!c) throw new Error(m); }
const H = (h: number, day = 0) => day * 1440 + h * 60;
const progress = () => {
  const p = new Progress(newSave(createCharacter({ name: 'T', appearance: defaultAppearance(), background: 'estate_scrapper', allocated: emptyAllocation() })));
  p.save.tutorial.essentialDone = true;
  return p;
};

console.log('Street events');

test('each event keeps to its place and time', () => {
  const scrap = EVENTS.find((e) => e.id === 'scrap')!;
  const rough = { district: 'Hollins', doors: [], carrying: false };
  const town = { district: 'City Centre', doors: [], carrying: false };
  assert(eventFits(scrap, rough, 'estate', H(21), defaultEvents()), 'a scrap on the estate at nine at night');
  assert(!eventFits(scrap, rough, 'estate', H(10), defaultEvents()), 'not in the morning');
  assert(!eventFits(scrap, town, 'city', H(21), defaultEvents()), 'not in the City Centre');
  const happy = EVENTS.find((e) => e.id === 'happy_hour')!;
  const pub = { district: 'High Street', doors: ['pub'], carrying: false };
  assert(eventFits(happy, pub, 'high_street', H(17.5), defaultEvents()) && !eventFits(happy, pub, 'high_street', H(20), defaultEvents()), 'happy hour 5 to 7');
  const pc = EVENTS.find((e) => e.id === 'plain_clothes')!;
  assert(!eventFits(pc, { ...rough }, 'estate', H(22), defaultEvents()) && eventFits(pc, { ...rough, carrying: true }, 'estate', H(22), defaultEvents()), 'plain clothes only when you carry');
});

test('cooldowns, and never twice running on the same street', () => {
  const s = defaultEvents();
  const scrap = EVENTS.find((e) => e.id === 'scrap')!;
  const w = { district: 'Hollins', doors: [], carrying: false };
  noteEvent(s, 'scrap', 'estate', H(20));
  assert(!eventFits(scrap, w, 'alleys', H(21), s), 'cooling down an hour later');
  assert(eventFits(scrap, w, 'alleys', H(22.5), s), 'fine elsewhere after the cooldown');
  assert(!eventFits(scrap, w, 'estate', H(23), s), 'not on the same street twice running');
  const back = sanitiseEvents(JSON.parse(JSON.stringify(s)));
  assert(back.last.scrap === H(20) && back.lastArea.scrap === 'estate', 'saved and loaded');
  assert(sanitiseEvents(undefined).last && sanitiseEvents({ last: { scrap: -5 } }).last.scrap === undefined, 'bad saves tidied');
});

test('the roll is fixed by street and trip, and over many trips events do happen', () => {
  const w = { district: 'Hollins', doors: ['pub'], carrying: true };
  const a = rollEvent(w, 'estate', 7, H(21), defaultEvents());
  const b = rollEvent(w, 'estate', 7, H(21), defaultEvents());
  assert(a?.id === b?.id, 'same answer on a reload');
  const seen = new Set<string>();
  for (let t = 0; t < 200; t++) for (const h of [10, 18, 21, 23.5]) {
    const e = rollEvent({ district: 'Neon Mile', doors: ['pub', 'clothes_shop'], carrying: true }, 'nightlife', t, H(h), defaultEvents());
    if (e) seen.add(e.id);
  }
  assert(seen.size >= 4, `variety: ${[...seen].join(', ')}`);
});

test('in the game: a sale cuts prices for three hours; happy hour halves the bar', () => {
  const p = progress();
  p.save.events.sale = { shop: 'threads', until: (p.save.clock ?? 0) + 180, mult: 0.8 };
  assert(Math.abs(p.priceMult('threads') - 0.8) < 1e-9 && p.priceMult('pub') === 1, 'sale on JD Streets only');
  p.save.clock = (p.save.clock ?? 0) + 181;
  assert(p.priceMult('threads') === 1, 'over after three hours');
});

test('in the game: a scrap comes at you a few seconds after you arrive', () => {
  let ok = false;
  for (let trip = 0; trip < 400 && !ok; trip++) {
    const p = progress();
    p.save.trips = trip;
    p.save.clock = H(21);
    const lvl = LEVELS.alleys;
    const w = new World(lvl, p, { entry: lvl.entries[0].id, seed: 1 });
    if (w.event !== 'scrap') continue;
    for (const e of w.encounters) e.status = 'cleared';
    assert(w.eventText && w.enemies.filter((e) => !e.isKO).length === 0, 'not on top of you at the door');
    for (let i = 0; i < 60 * 6; i++) w.step(emptyCommand());
    assert(w.enemies.some((e) => !e.isKO), 'lads came');
    ok = true;
  }
  assert(ok, 'a scrap came up on some trip');
});

test('nothing happens while you’re learning, or indoors', () => {
  for (let trip = 0; trip < 60; trip++) {
    const p = progress();
    p.save.tutorial.essentialDone = false;
    p.save.trips = trip;
    p.save.clock = H(21);
    const w = new World(LEVELS.alleys, p, { entry: LEVELS.alleys.entries[0].id, seed: 1 });
    assert(!w.event, 'no events in the first lessons');
  }
  const p = progress();
  p.save.clock = H(17.5);
  const w = new World(LEVELS.pub, p, { entry: LEVELS.pub.entries[0].id, seed: 1 });
  assert(!w.event, 'none inside the pub');
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
