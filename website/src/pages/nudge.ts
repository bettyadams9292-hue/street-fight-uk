/**
 * The little message at the top of Your account (Leeko, 25 Dec 2026): the 3D game for somebody who hasn't bought it,
 * some cash or lives for somebody who has. Its buttons go straight to the checkout, so it only ever offers what can be
 * bought today: with payments off, or nothing on sale, there's no message. Nothing for a restricted account, or one
 * with a licence code already waiting on it. On a phone it's a small card: a short line and a normal button, so it's
 * a flick to get past (Leeko, 25 Dec 2026).
 */
import { GAME_LICENCE, gbp, inGame, PRODUCTS, type Product, type ProductKind } from '../data/store.js';
import { EARLY_ACCESS, RELEASE } from '../config.js';
import { h } from '../lib/dom.js';
import { clockLine } from './countdown.js';
import { hasPlayed } from '../lib/played.js';
import { buyButton, canBuy, priced, words } from './store.js';
import { bundleArt } from './storeArt.js';

/** Our pick of a kind if it's on sale, or the nearest one to it that is. */
async function offer(kind: ProductKind): Promise<Product | null> {
  const all = PRODUCTS.filter((p) => p.kind === kind);
  const pick = all.find((p) => p.highlight) ?? all[0];
  const near = [...all].sort((a, b) => Math.abs(a.pricePence - pick.pricePence) - Math.abs(b.pricePence - pick.pricePence));
  for (const p of near) if (await canBuy(p.id)) return p;
  return null;
}

export async function accountNudge(who: { owns: boolean; reserved: boolean; restricted: boolean; cash: number; lives: number }): Promise<HTMLElement | null> {
  if (who.restricted || who.reserved) return null;
  return who.owns ? packsNudge(who.cash, who.lives) : gameNudge();
}

async function gameNudge(): Promise<HTMLElement | null> {
  if (GAME_LICENCE.pricePence == null || !(await canBuy(GAME_LICENCE.id))) return null;
  const price = gbp(GAME_LICENCE.pricePence);
  const played = hasPlayed();
  return h('section.nudge', { 'data-nudge': 'game', 'aria-labelledby': 'nudge-title' },
    bundleArt(GAME_LICENCE.id),
    h('div.nudge-words',
      h('h2', { id: 'nudge-title' }, played ? 'You’ve only seen it from the side' : 'There’s a way round the back'),
      h('p.off-phone', played
        ? 'You know Tanner Road left to right. In 3D you can walk round the back of the garages, and online, half the people looking at you funny are real.'
        : 'Out of your own front door, down Tanner Road and off wherever you fancy, with other players on the same streets doing the same.'),
      h('p', ...words(`Buy it now and you’re in from the first day of early access, ${EARLY_ACCESS.short}, with the full game yours when it’s out ${RELEASE}.`, `Buy it now: early access on ${EARLY_ACCESS.short}, and the full game ${RELEASE}.`)),
      h('p.nudge-cd.off-phone', 'Doors open in ', clockLine()),
      h('div.nudge-acts',
        buyButton(GAME_LICENCE.id, `Get it for ${price}`, `Buy Hard Graft 3D and Online for ${price}`))));
}

async function packsNudge(cash: number, lives: number): Promise<HTMLElement | null> {
  const offers = (await Promise.all([offer('cash'), offer('lives')])).filter((p): p is Product => !!p);
  if (!offers.length) return null;
  const many = (n: number) => (n === 1 ? 'one life' : `${n} lives`);
  const has = !cash && !lives ? 'You own the game, and that’s all you own. No cash, no lives.'
    : !lives ? `There’s ${inGame(cash)} with your name on it, and no lives to go with it.`
      : !cash ? `You’ve got ${many(lives)} put by and not a penny to spend.`
        : `There’s ${inGame(cash)} and ${many(lives)} with your name on. The next boss won’t think that’s a lot.`;
  return h('section.nudge.packs', { 'data-nudge': 'packs', 'aria-labelledby': 'nudge-title' },
    h('div.nudge-words',
      h('h2', { id: 'nudge-title' }, !cash && !lives ? 'Skint already?' : 'Got enough?'),
      h('p', ...words(`${has} Top up now and it’ll be sat on this account, ready for when we switch cash and lives on in the game.`, 'Get some cash and lives put by, ready for when we switch them on in the game.'))),
    h('ul.nudge-packs', offers.map((p) => h('li',
      bundleArt(p.id),
      h('div',
        h('h3', p.name),
        h('p', p.note),
        buyButton(p.id, priced('Buy for', p.pricePence), `${p.name}, ${p.kind === 'cash' ? `${inGame(p.amount)} in-game cash` : many(p.amount)}, ${gbp(p.pricePence)}`))))),
    h('a.nudge-link.off-phone', { href: '/store' }, 'See everything in the Store'));
}
