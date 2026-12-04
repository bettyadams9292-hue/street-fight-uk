/** Waiting on a bench or at home (world/waiting.ts): the choices, the clock, the needs, and what refuses. */
import { defaultAppearance } from '../src/character/Appearance';
import { createCharacter, emptyAllocation } from '../src/character/Character';
import { newSave, Progress } from '../src/progress/Progress';
import { clockOf, hourOf, minuteOfDay } from '../src/world/clock';
import { WAIT_MAX, waitChoices, waitFor } from '../src/world/waiting';

let passed = 0;
let failed = 0;
function test(name: string, fn: () => void): void {
  try { fn(); passed++; console.log(`  ok   ${name}`); } catch (e) { failed++; console.log(`  FAIL ${name}\n       ${(e as Error).message}`); }
}
function assert(c: unknown, msg: string): asserts c { if (!c) throw new Error(msg); }
const fresh = () => new Progress(newSave(createCharacter({ name: 'T', appearance: defaultAppearance('male'), background: 'estate_scrapper', allocated: emptyAllocation() })));
const at = (h: number) => (2 * 24 + h) * 60;

test('the choices: an hour, then each time of day within 16 hours, soonest first', () => {
  const c = waitChoices(at(9));
  assert(c[0].id === 'hour' && c[0].minutes === 60, 'an hour first');
  assert(c.map((x) => x.id).join() === 'hour,midday,evening,night', `from 09:00: ${c.map((x) => x.id)}`);
  const late = waitChoices(at(23));
  assert(late.some((x) => x.id === 'morning' && x.minutes === 9 * 60), 'from 23:00 the morning is nine hours off');
  for (const t of [0, 5, 13, 21]) for (const x of waitChoices(at(t))) assert(x.minutes > 0 && x.minutes <= WAIT_MAX, `${t}: ${x.id} ${x.minutes}`);
});

test('waiting moves the clock to the time picked', () => {
  const p = fresh();
  p.save.clock = at(15) + 20;
  const evening = waitChoices(clockOf(p)).find((x) => x.id === 'evening')!;
  const r = waitFor(p, evening.minutes, false);
  assert(r.ok && hourOf(clockOf(p)) === 18 && minuteOfDay(clockOf(p)) === 18 * 60, `woke at ${clockOf(p)}`);
});

test('the time costs what it would: hungrier, a little rested, slower at home', () => {
  const out = fresh();
  const home = fresh();
  for (const p of [out, home]) {
    p.save.needs.hunger = 90;
    p.save.needs.energy = 40;
    p.save.needs.bladder = 0;
  }
  assert(waitFor(out, 6 * 60, false).ok && waitFor(home, 6 * 60, true).ok, 'waited');
  assert(out.save.needs.hunger < 90 && home.save.needs.hunger > out.save.needs.hunger, `hunger out ${out.save.needs.hunger.toFixed(0)} home ${home.save.needs.hunger.toFixed(0)}`);
  assert(out.save.needs.energy > 40, 'rested a bit');
  assert(out.save.playTime === 0, 'the businesses’ play clock is untouched');
});

test('too hungry or bursting: refused, nothing moves', () => {
  const p = fresh();
  const before = clockOf(p);
  p.save.needs.hunger = 5;
  assert(!waitFor(p, 120, false).ok && clockOf(p) === before, 'waited starving');
  p.save.needs.hunger = 80;
  p.save.needs.bladder = 95;
  assert(!waitFor(p, 120, false).ok && clockOf(p) === before, 'waited bursting');
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
