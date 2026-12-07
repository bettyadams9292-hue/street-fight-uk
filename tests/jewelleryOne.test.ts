/**
 * Jewellery is one thing (Leeko, 7 Dec 2026): every piece lives in the jewellery box however it came (bought,
 * found on the floor, a job's reward, mugged off someone, lifted in a robbery), is worn from the box, and can be
 * sold: clean pieces to the jeweller or the pawn shop, stolen ones to the pawn shop only. Old saves' loose and
 * worn jewellery items move into the box, still on if they were on.
 */
import { defaultAppearance } from '../src/character/Appearance';
import { createCharacter, emptyAllocation } from '../src/character/Character';
import { newSave, Progress } from '../src/progress/Progress';
import { ITEMS } from '../src/items/items';
import { JEWEL_ITEMS, LEGACY_LOOKS, JEWELS, jewelBuyback, jewelOfItem } from '../src/items/jewellery';
import { isWorn, pawnJewel, pawnJewelOffer, pieceName, sellJewel, wearJewel, wornLooks } from '../src/items/jewelleryBox';
import { book, stolenValue } from '../src/world/custody';

let passed = 0;
let failed = 0;
function test(name: string, fn: () => void): void {
  try {
    fn();
    passed++;
    console.log(`  ok   ${name}`);
  } catch (e) {
    failed++;
    console.log(`  FAIL ${name}\n       ${(e as Error).message}`);
  }
}
function assert(c: unknown, msg: string): asserts c {
  if (!c) throw new Error(msg);
}
const fresh = () => new Progress(newSave(createCharacter({ name: 'T', appearance: defaultAppearance(), background: 'estate_scrapper', allocated: emptyAllocation() })));
const jewelIds = [...Object.keys(JEWEL_ITEMS), ...Object.keys(LEGACY_LOOKS)];
const last = (p: Progress) => p.save.jewellery.owned[p.save.jewellery.owned.length - 1];

console.log('Jewellery: one box');

test('every jewellery item, clean or stolen, goes in the box and never your pockets', () => {
  for (const id of jewelIds) {
    for (const stolen of [false, true]) {
      const p = fresh();
      const n = p.save.jewellery.owned.length;
      const left = p.giveItem(id, 1, stolen ? { stolen: true } : {});
      assert(!left, `${id}: nothing left over`);
      assert(!p.save.inventory.some((x) => x.id === id), `${id}${stolen ? ' (stolen)' : ''}: not in your pockets`);
      assert(p.save.jewellery.owned.length === n + 1, `${id}: one more in the box`);
      const o = last(p);
      assert(o.from === id && !!o.stolen === stolen && o.id === jewelOfItem(id)!.id, `${id}: the right piece, stolen ${stolen}`);
      assert(pieceName(o) === ITEMS[id].name, `${id}: keeps its name`);
    }
  }
});

test('found or stolen, it can be worn, and it shows on you', () => {
  const p = fresh();
  p.giveItem('chain_cuban', 1, { stolen: true });
  const o = last(p);
  assert(wearJewel(p, o.uid).ok && isWorn(p.save, o.uid), 'wearing a stolen chain');
  assert(wornLooks(p.save).necklace?.id === JEWEL_ITEMS.chain_cuban.id, 'drawn on the character');
});

test('sold: clean to the jeweller or the pawn shop, stolen to the pawn shop only, never while worn', () => {
  const p = fresh();
  p.giveItem('ring_gold');
  const clean = last(p);
  const cash = p.save.cash.pocket;
  const r = sellJewel(p, clean.uid);
  assert(r.ok && p.save.cash.pocket === cash + jewelBuyback(JEWELS[clean.id], clean.finish), 'the jeweller pays his buyback');
  p.giveItem('ring_gold', 1, { stolen: true });
  const hot = last(p);
  assert(!sellJewel(p, hot.uid).ok, 'the jeweller won’t touch a stolen ring');
  assert(pawnJewelOffer(hot) < pawnJewelOffer({ ...hot, stolen: false }), 'hot gear fetches less at the pawn shop');
  wearJewel(p, hot.uid);
  assert(!pawnJewel(p, hot.uid).ok, 'not while it’s on');
  p.save.jewellery.worn = {};
  const before = p.save.cash.pocket;
  const sold = pawnJewel(p, hot.uid);
  assert(sold.ok && p.save.cash.pocket === before + pawnJewelOffer(hot) && !p.save.jewellery.owned.some((o) => o.uid === hot.uid), 'the pawn shop buys it');
  assert(p.save.pawn.itemsSold === 1, 'counted at the pawn shop');
});

test('booked in: stolen jewellery, worn or not, is taken with the rest; clean pieces stay', () => {
  const p = fresh();
  p.giveItem('watch_gold', 1, { stolen: true });
  const hot = last(p);
  wearJewel(p, hot.uid);
  p.giveItem('chain_cheap');
  const clean = last(p);
  assert(stolenValue(p) >= ITEMS.watch_gold.value, 'counted in what the stolen goods are worth');
  const b = book(p);
  assert(b.seized >= 1 && p.save.police.seized.some((x) => x.id === 'watch_gold' && x.stolen), 'in the property store as the watch it was');
  assert(!p.save.jewellery.owned.some((o) => o.uid === hot.uid) && !p.save.jewellery.worn.watch, 'gone from the box and off your wrist');
  assert(p.save.jewellery.owned.some((o) => o.uid === clean.uid), 'the clean chain stays');
});

test('a piece with stats of its own keeps them when worn from the box (Nan’s lucky chain)', () => {
  const p = fresh();
  p.wearNew('lucky_chain');
  const o = p.save.jewellery.owned.find((x) => x.from === 'lucky_chain')!;
  assert(o && p.save.jewellery.worn.necklace === o.uid && !p.save.worn.neck, 'on from the box, not the neck slot');
  const mods: { id: string; add?: number }[] = [];
  const fake = { stats: { removeModifiersFrom() {}, addModifier(m: { id: string; add?: number }) { mods.push(m); }, maxPoise: 0 }, poise: 0 };
  p.applyModifiers(fake as never);
  assert(mods.some((m) => m.id.startsWith('gear_jewel_necklace') && m.add === 3), '+3 Technique');
});

test('old saves: jewellery items in pockets, the stash and worn in their slots move into the box, still on', () => {
  const p0 = fresh();
  const s = p0.save;
  s.inventory.push(p0.newStack('ring_signet'), p0.newStack('watch_diver', 1, { stolen: true }));
  s.storage.push(p0.newStack('earring_silver'));
  s.worn.neck = p0.newStack('chain_gold');
  s.worn.mouth = p0.newStack('mouthguard');
  const p = new Progress(s);
  assert(!p.save.inventory.some((x) => jewelOfItem(x.id)) && !p.save.storage.some((x) => jewelOfItem(x.id)), 'nothing loose');
  assert(!p.save.worn.neck && p.save.worn.mouth?.id === 'mouthguard', 'the chain left its slot; the gumshield stays');
  const chain = p.save.jewellery.owned.find((o) => o.from === 'chain_gold');
  assert(chain && p.save.jewellery.worn.necklace === chain.uid, 'and is still on, from the box');
  assert(p.save.jewellery.owned.find((o) => o.from === 'watch_diver')?.stolen, 'stolen stays stolen');
  const again = new Progress(p.save);
  assert(again.save.jewellery.owned.length === p.save.jewellery.owned.length, 'loading again changes nothing');
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
