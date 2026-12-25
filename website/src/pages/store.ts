/**
 * The Store: the game itself first, then in-game £ and lives. Browsable by anyone. Buying goes through the site's
 * server (api/checkout.js) to Stripe, and only Stripe's signed webhook marks anything paid (docs/PLATFORM.md,
 * Store and payments). While payments are off (the database's payments_enabled and the server's PAYMENTS_ENABLED)
 * every button says so and nothing is charged.
 *
 * On a phone (upright or sideways) it's three tabs, one kind of thing at a time, with small tiles and the small print
 * folded away; `.on-phone` and `.off-phone` pick the shorter or the full words (site.css, store). A computer shows it all.
 */
import { GAME_GIFT, GAME_LICENCE, gbp, inGame, PRODUCTS, type Product } from '../data/store.js';
import { bearer, currentUser, ready, rpc, select } from '../lib/auth.js';
import { h, icon, toast } from '../lib/dom.js';
import { go, type Page } from '../lib/router.js';
import { EARLY_ACCESS, RELEASE } from '../config.js';
import { clock, PLATFORM_WORDS } from './countdown.js';
import { pageHead } from './shared.js';
import { giftCode, myGifts } from './gifts.js';
import { bundleArt } from './storeArt.js';

/** The same thing said twice: in full, and short enough for a phone. */
export const words = (full: string, phone: string) => [h('span.off-phone', full), h('span.on-phone', phone)];
/** "Buy for £1.99", or just the price on a phone's small tile. */
export const priced = (verb: string, pence: number) => [h('span.off-phone', `${verb} `), gbp(pence)];

const CLOSED = 'Online purchases aren\u2019t open yet. Nothing has been charged.';

/** Is the Store taking payments? Asked of the database; off if it can't be reached. */
let openCheck: Promise<boolean> | null = null;
const storeOpen = () => (openCheck ??= rpc<boolean>('payments_enabled').catch(() => false));

/** What the database will sell. A pack it hasn't got yet (a migration still to run) says Coming soon, not Buy. */
let saleCheck: Promise<Set<string>> | null = null;
const onSale = () => (saleCheck ??= select<{ id: string }>('products', 'select=id&active=eq.true').then((r) => new Set(r.map((p) => p.id))).catch(() => new Set<string>()));
export const canBuy = async (id: string) => (await storeOpen()) && (await onSale()).has(id);

async function buy(id: string, btn: HTMLButtonElement): Promise<void> {
  if (!(await storeOpen())) return toast(CLOSED);
  if (!(await canBuy(id))) return toast('That one isn\u2019t on sale yet. Nothing has been charged.');
  if (!currentUser()) {
    toast('Log in, or make a free account, to buy.');
    return go(`/login?next=${encodeURIComponent(location.pathname)}`);
  }
  const label = [...btn.childNodes];
  btn.disabled = true;
  btn.textContent = 'Opening checkout\u2026';
  try {
    const token = await bearer();
    const res = await fetch('/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ product: id }),
    });
    const body = await res.json().catch(() => ({}));
    if (res.ok && body.url) {
      location.assign(body.url);
      return;
    }
    toast(body.message ?? (body.error === 'already_owned' ? 'You already own Hard Graft.' : body.error === 'email_not_verified' ? 'Verify your email first.' : CLOSED));
  } catch {
    toast('We couldn\u2019t open the checkout. Nothing has been charged.');
  } finally {
    btn.disabled = false;
    btn.replaceChildren(...label);
  }
}

export function buyButton(id: string, label: string | (string | Node)[], aria: string): HTMLElement {
  const b = h('button.btn.store-buy', { type: 'button', 'aria-label': aria }, label) as HTMLButtonElement;
  b.addEventListener('click', () => void buy(id, b));
  void canBuy(id).then((open) => {
    if (open) {
      b.classList.add('red');
      b.classList.remove('store-buy');
    } else {
      b.textContent = 'Coming soon';
      b.setAttribute('aria-label', `${aria}: coming soon`);
    }
  });
  return b;
}

function gameCard(): HTMLElement {
  const price = GAME_LICENCE.pricePence;
  const act = h('div.store-game-acts');
  const paint = async () => {
    await ready;
    const me = currentUser();
    const owns = me ? await rpc<{ owns_game: boolean }>('my_entitlement').then((e) => e.owns_game).catch(() => false) : false;
    act.closest('.product')?.classList.toggle('is-owned', owns);
    act.replaceChildren(owns
      ? h('a.btn.red', { href: '/account' }, 'You own it')
      : buyButton(GAME_LICENCE.id, price != null ? `Buy for ${gbp(price)}` : 'Buy Hard Graft', 'Buy Hard Graft'));
    act.append(h('p.product-note', owns ? `You\u2019re in for early access on ${EARLY_ACCESS.short} and the full game after it. We\u2019ll have your key ready in time.` : h('span', 'Already got a code? ', h('a', { href: '/activate' }, 'Activate it'))));
  };
  void paint();
  return h('li.product.is-pick', { 'data-kind': 'game' },
    h('span.product-pick', 'Early access'),
    bundleArt(GAME_LICENCE.id),
    h('h3', 'Hard Graft'),
    h('p.product-amount', h('b', 'Yours'), h('span', 'for good')),
    h('p.product-note', ...words(`Step out of 14 Tanner Road into the whole town in 3D. You\u2019re in from the first day of early access, ${EARLY_ACCESS.short}, and the full game\u2019s yours when it\u2019s out ${RELEASE}, online and all. We\u2019ll give you a key for ${PLATFORM_WORDS.replace(' and ', ' or ')}.`, `In from day one of early access, and the full game\u2019s yours ${RELEASE}. Comes with a key for ${PLATFORM_WORDS.replace(' and ', ' or ')}.`)),
    h('p.product-price', price != null ? gbp(price) : 'Price soon'),
    act);
}

function giftCard(): HTMLElement {
  const price = GAME_GIFT.pricePence;
  return h('li.product', { 'data-kind': 'game', id: 'gift' },
    bundleArt(GAME_GIFT.id),
    h('h3', 'Gift it to a friend'),
    h('p.product-amount', h('b', 'Theirs'), h('span', 'for good')),
    h('p.product-note', ...words('You know somebody who thinks they could have you in a fight. Get them the game and find out. We\u2019ll give you a code to send them, and once they\u2019ve put it in they\u2019ve got early access and the full game, same as you would. You don\u2019t need to own it yourself.', 'Know somebody who thinks they could have you in a fight? Get them the game and find out. We\u2019ll give you a code to send them.')),
    h('p.product-price', price != null ? gbp(price) : 'Price soon'),
    h('div.store-game-acts',
      buyButton(GAME_GIFT.id, price != null ? `Gift it for ${gbp(price)}` : 'Gift it', 'Buy Hard Graft for a friend'),
      h('p.product-note', h('span', 'Bought one already? ', h('a', { href: '/account' }, 'Get the code')))));
}

export function storePage(): Page {
  const cash = PRODUCTS.filter((p) => p.kind === 'cash');
  const lives = PRODUCTS.filter((p) => p.kind === 'lives');
  const notice = h('div.wrap');
  // Sent here by the /play gate: signed in, but this account doesn't have the game.
  // Back from Stripe's page without paying.
  if (new URLSearchParams(location.search).get('checkout') === 'cancelled') notice.append(h('div.note', { role: 'note' },
    h('p', h('b', 'Checkout closed. '), 'Nothing has been charged. You can buy whenever you\u2019re ready.')));
  if (new URLSearchParams(location.search).get('need') === 'game') notice.append(h('div.note', { role: 'note' },
    h('p', h('b', 'The original is free. '), 'Log in with your free account and play it from the Original page. What\u2019s below is the full game: early access on 15 October 2027, then the full release in early 2028.')));
  void storeOpen().then((open) => {
    if (!open) notice.append(h('div.note', { role: 'note' },
      h('p', h('b', 'The Store isn\u2019t open yet. '), 'You can look round, but you can\u2019t buy anything yet and we won\u2019t ask for your payment details. Packs and prices may still change. When it opens, what you buy goes on your account and follows you to every device you play on.')));
  });
  const parts: [string, string][] = [['game', 'The game'], ['cash', 'Cash'], ['lives', 'Lives']];
  const show = (part: string) => {
    el.dataset.show = part;
    for (const t of tabs) t.setAttribute('aria-pressed', String(t.dataset.part === part));
  };
  const tabs = parts.map(([part, label]) => h('button.store-tab', { type: 'button', 'data-part': part, on: { click: () => show(part) } }, label));
  const terms = h('ul.terms', { id: 'store-terms' });
  terms.append(
    h('li', icon('tag', 22), h('div', h('b', 'Prices include VAT'), h('span', 'Everything is in pounds sterling, with VAT already added.'))),
    h('li', icon('user', 22), h('div', h('b', 'On your account'), h('span', 'You buy while logged in, and it goes on that account straight away: no code to type in. One game licence per account; it can\u2019t be moved to another account. A game bought as a gift comes as a code instead, and goes on the account of whoever puts it in. If you somehow pay for the game twice, the second payment is given back automatically.'))),
    h('li', icon('clock', 22), h('div', h('b', 'Early access and your key'), h('span', `A game licence gets you into early access, which opens at midday, UK time, on ${EARLY_ACCESS.day}, and the full game when it\u2019s released in ${RELEASE}. You\u2019ll get a key for ${PLATFORM_WORDS.replace(' and ', ' or ')} in time for early access. We can\u2019t give you a PlayStation key, so if that\u2019s where you play, wait for the full release there. Until the full release the game isn\u2019t finished, so expect bugs, and expect things to change.`))),
    h('li', icon('lock', 22), h('div', h('b', 'Only for Hard Graft'), h('span', 'In-game cash and lives aren\u2019t real money. They can\u2019t be swapped back, sold or moved to another account.'))),
    h('li', icon('shield', 22), h('div', h('b', 'Paid means paid'), h('span', 'Payments are taken by Stripe, who email your receipt. Nothing is added to your account until the payment is confirmed, and your purchases are listed on your account page. A refunded game licence or pack is taken back off the account.'))),
    h('li', icon('user', 22), h('div', h('b', 'Under 18?'), h('span', 'Ask a parent or guardian before you buy anything.'))),
    h('li', icon('fist', 22), h('div', h('b', 'Always optional'), h('span', 'Everything in the story can be earned by playing. You never have to buy cash or lives.'))),
    h('li', icon('chat', 22), h('div', h('b', 'Need a hand?'), h('span', 'Post in Bug Reports and we\u2019ll sort it out.'))),
  );
  const more = h('button.store-more', { type: 'button', 'aria-expanded': 'false', 'aria-controls': 'store-terms' }, 'Good to know', icon('chevronDown', 20));
  more.addEventListener('click', () => more.setAttribute('aria-expanded', String(terms.classList.toggle('is-open'))));
  const el: HTMLElement = h('div.store',
    pageHead('Store', 'Get in early, get one for a mate, and get some money behind you before you set foot in Brack.', 4),
    notice,
    h('div.wrap.store-tabs', { role: 'group', 'aria-label': 'What are you after?' }, tabs),
    h('section.sec.store-part', { 'data-part': 'game', 'aria-labelledby': 'game-title' }, h('div.wrap',
      h('div.sec-head',
        h('div', h('h2.h-sec', { id: 'game-title' }, 'The full game'), h('p.muted', { style: { marginTop: '14px' } }, ...words('You\u2019ve seen the town from the side. This is the one you walk round, with your own front door, a pub you can get thrown out of and, once you go online, streets full of other players. Pay once and you\u2019ve got early access and everything after it. The original\u2019s still free if you\u2019d like to get to know the place first.', 'Pay once. That\u2019s early access and the full game, yours for good.')))),
      h('div.store-cd', h('p', h('b', 'Early access'), h('span', h('i.cd-dow', 'Friday '), `${EARLY_ACCESS.short}, midday`)), clock()),
      h('ul.store-grid.two', gameCard(), giftCard()),
    )),
    h('section.sec.store-part', { 'data-part': 'cash', 'aria-labelledby': 'cash-title' }, h('div.wrap',
      h('div.sec-head',
        h('div', h('h2.h-sec', { id: 'cash-title' }, 'In-game cash'), h('p.muted', { style: { marginTop: '14px' } }, ...words('Brack\u2019s a different town when you\u2019ve got money. Get some in now and it\u2019ll be sat on your account, ready for when we switch it on in the game.', 'It\u2019ll be sat on your account, ready for when we switch it on in the game.')))),
      h('ul.store-grid.five', cash.map(card)),
    )),
    h('section.sec.store-part', { 'data-part': 'lives', 'aria-labelledby': 'lives-title' }, h('div.wrap',
      h('div.sec-head',
        h('div', h('h2.h-sec', { id: 'lives-title' }, 'Lives'), h('p.muted', { style: { marginTop: '14px' } }, ...words('Lives arrive in a future update, and when they do, running out in front of a boss is going to hurt. Have a few put by.', 'Lives arrive in a future update. Have a few put by for when they do.')))),
      h('ul.store-grid', lives.map(card)),
    )),
    h('section.sec.store-terms', { 'aria-labelledby': 'terms-title' }, h('div.wrap',
      h('h2.h-sub', { id: 'terms-title', style: { marginBottom: '28px' } }, 'Good to know'),
      more,
      h('p.store-kid.on-phone', 'Prices include VAT. Under 18? Ask a parent or guardian before you buy anything.'),
      terms,
    )),
  );
  show('game');
  return { el, meta: { title: 'Store', description: 'Get Hard Graft before it opens: early access from 15 October 2027 and the full game in early 2028, for one price. In-game cash and lives too.' } };
}

function card(p: Product): HTMLElement {
  const big = p.kind === 'cash' ? inGame(p.amount) : String(p.amount);
  const unit = p.kind === 'cash' ? 'in-game' : p.amount === 1 ? 'life' : 'lives';
  return h(`li.product${p.highlight ? '.is-pick' : ''}`, { 'data-kind': p.kind },
    p.highlight ? h('span.product-pick', 'Our pick') : null,
    bundleArt(p.id),
    h('h3', p.name),
    h('p.product-amount', h('b', big), h('span', unit)),
    p.bonus ? h('p.product-bonus', `+ ${inGame(p.bonus)} extra`) : null,
    h('p.product-note', p.note),
    h('p.product-price', gbp(p.pricePence)),
    buyButton(p.id, priced('Buy for', p.pricePence), `${p.name}, ${gbp(p.pricePence)}`),
  );
}

// ------------------------------------------------------------------------------------------- after checkout
/**
 * Where Stripe sends people back. It says nothing is done until the database says the order is paid: a return
 * from Stripe isn't proof of payment, only the signed webhook is.
 */
export function thanksPage(): Page {
  const id = new URLSearchParams(location.search).get('order') ?? '';
  const box = h('div.acct');
  const say = (...kids: (string | Node)[]) => box.replaceChildren(h('div.note', { role: 'status' }, h('p', ...kids)),
    h('div.controls-row', { style: { marginTop: '20px' } }, h('a.btn.red', { href: '/account' }, 'Your account'), h('a.btn', { href: '/store' }, 'Back to the Store')));
  let stop = false;
  const watch = async () => {
    await ready;
    if (!currentUser()) return say('Log in to see your order.');
    if (!/^[0-9a-f-]{36}$/.test(id)) return say('We couldn\u2019t find that order. Your purchases are on your account page.');
    for (let i = 0; i < 30 && !stop; i++) {
      const [o] = await select<{ status: string; product_id: string }>('orders', `select=status,product_id&id=eq.${id}`).catch(() => []);
      if (o?.status === 'paid' && o.product_id === GAME_GIFT.id) {
        const code = (await myGifts()).find((g) => g.order_id === id)?.code;
        say(h('b', 'Payment confirmed. '), code ? 'Here\u2019s the code for your friend. They make a free account, put it in on the Activate page and the game\u2019s theirs. It works once, and it\u2019s on your account page if you need it again.' : 'Your friend\u2019s code is on your account page.');
        if (code) box.firstElementChild?.after(giftCode(code));
        return;
      }
      if (o?.status === 'paid') return say(h('b', 'Payment confirmed. '), 'It\u2019s on your account now, and Stripe has emailed your receipt. If it was the game, that\u2019s you in for early access on 15 October 2027 and the full game after it. We\u2019ll have your key ready in time.');
      if (o?.status === 'failed' || o?.status === 'cancelled') return say(h('b', 'That payment didn\u2019t go through. '), 'Nothing has been added and you haven\u2019t been charged for it.');
      if (o?.status === 'refunded') return say('That order has been refunded.');
      say(h('b', 'Confirming your payment\u2026 '), 'This usually takes a few seconds. Please don\u2019t pay again.');
      await new Promise((r) => setTimeout(r, 3000));
    }
    if (!stop) say(h('b', 'Still confirming. '), 'Your payment is being checked. Your account updates as soon as it\u2019s confirmed; you don\u2019t need to pay again. If it doesn\u2019t appear within an hour, post in Bug Reports.');
  };
  void watch();
  return {
    el: h('div', pageHead('Thanks', 'Your order is being confirmed.', 4), h('section.sec.acct-sec', h('div.wrap', box))),
    meta: { title: 'Thanks', description: 'Your Hard Graft order.' },
    dispose: () => { stop = true; },
  };
}
