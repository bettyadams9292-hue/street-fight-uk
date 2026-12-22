/**
 * The Store: the game itself first, then in-game £ and lives. Browsable by anyone. Buying goes through the site's
 * server (api/checkout.js) to Stripe, and only Stripe's signed webhook marks anything paid (docs/PLATFORM.md,
 * Store and payments). While payments are off (the database's payments_enabled and the server's PAYMENTS_ENABLED)
 * every button says so and nothing is charged.
 */
import { GAME_LICENCE, gbp, inGame, PRODUCTS, type Product } from '../data/store.js';
import { bearer, currentUser, ready, rpc, select } from '../lib/auth.js';
import { h, icon, toast } from '../lib/dom.js';
import { go, type Page } from '../lib/router.js';
import { pageHead } from './shared.js';
import { bundleArt } from './storeArt.js';

const CLOSED = 'Online purchases aren\u2019t open yet. Nothing has been charged.';

/** Is the Store taking payments? Asked of the database; off if it can't be reached. */
let openCheck: Promise<boolean> | null = null;
const storeOpen = () => (openCheck ??= rpc<boolean>('payments_enabled').catch(() => false));

async function buy(id: string, btn: HTMLButtonElement): Promise<void> {
  if (!(await storeOpen())) return toast(CLOSED);
  if (!currentUser()) {
    toast('Log in, or make a free account, to buy.');
    return go(`/login?next=${encodeURIComponent('/store')}`);
  }
  const label = btn.textContent ?? '';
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
    btn.textContent = label;
  }
}

function buyButton(id: string, label: string, aria: string): HTMLElement {
  const b = h('button.btn.store-buy', { type: 'button', 'aria-label': aria }, label) as HTMLButtonElement;
  b.addEventListener('click', () => void buy(id, b));
  void storeOpen().then((open) => {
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
    act.replaceChildren(owns
      ? h('a.btn.red', { href: '/account' }, 'You own it')
      : buyButton(GAME_LICENCE.id, price != null ? `Buy for ${gbp(price)}` : 'Buy 3D and Online', 'Buy Hard Graft 3D and Online'));
    act.append(h('p.product-note', owns ? 'It\u2019s on your account. The 3D game and online play will be there the day they launch.' : h('span', 'Already got a code? ', h('a', { href: '/activate' }, 'Activate it'))));
  };
  void paint();
  return h('li.product.is-pick', { 'data-kind': 'game' },
    h('span.product-pick', '3D and Online'),
    bundleArt(GAME_LICENCE.id),
    h('h3', 'Hard Graft 3D and Online'),
    h('p.product-amount', h('b', 'Yours'), h('span', 'for good')),
    h('p.product-note', 'The 3D game and online play, on your account the day they launch. We haven\u2019t set a date yet. One licence per account.'),
    h('p.product-price', price != null ? gbp(price) : 'Price soon'),
    act);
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
    h('p', h('b', 'The 2D game is free. '), 'Log in with your free account and press Play now. The licence below is for the 3D game and online play when they launch.')));
  void storeOpen().then((open) => {
    if (!open) notice.append(h('div.note', { role: 'note' },
      h('p', h('b', 'The Store isn\u2019t open yet. '), 'You can look round, but you can\u2019t buy anything yet and we won\u2019t ask for your payment details. Packs and prices may still change. When it opens, what you buy goes on your account and follows you to every device you play on.')));
  });
  const el = h('div',
    pageHead('Store', 'The 2D game is free. Here you can get the 3D and online version for when it launches, and top up your in-game cash and lives.', 4),
    notice,
    h('section.sec', { 'aria-labelledby': 'game-title' }, h('div.wrap',
      h('div.sec-head',
        h('div', h('h2.h-sec', { id: 'game-title' }, '3D and Online'), h('p.muted', { style: { marginTop: '14px' } }, 'The 2D game is free with a Hard Graft account, and accounts are free. Try it first. A licence puts the 3D game and online play on your account, ready for the day they launch.'))),
      h('ul.store-grid.lives', gameCard()),
    )),
    h('section.sec', { 'aria-labelledby': 'cash-title' }, h('div.wrap',
      h('div.sec-head',
        h('div', h('h2.h-sec', { id: 'cash-title' }, 'In-game cash'), h('p.muted', { style: { marginTop: '14px' } }, 'Kept on your account, ready for when the game reads it.'))),
      h('ul.store-grid', cash.map(card)),
    )),
    h('section.sec', { 'aria-labelledby': 'lives-title' }, h('div.wrap',
      h('div.sec-head',
        h('div', h('h2.h-sec', { id: 'lives-title' }, 'Lives'), h('p.muted', { style: { marginTop: '14px' } }, 'Lives are coming in a future update. Once they\u2019re in, these packs will top you up.'))),
      h('ul.store-grid.lives', lives.map(card)),
    )),
    h('section.sec', { 'aria-labelledby': 'terms-title' }, h('div.wrap',
      h('h2.h-sub', { id: 'terms-title', style: { marginBottom: '28px' } }, 'Good to know'),
      h('ul.terms',
        h('li', icon('tag', 22), h('div', h('b', 'Prices include VAT'), h('span', 'Everything is in pounds sterling, with VAT already added.'))),
        h('li', icon('user', 22), h('div', h('b', 'On your account'), h('span', 'You buy while logged in, and it goes on that account straight away: no code to type in. One game licence per account; it can\u2019t be moved to another account. If you somehow pay for the game twice, the second payment is given back automatically.'))),
        h('li', icon('lock', 22), h('div', h('b', 'Only for Hard Graft'), h('span', 'In-game cash and lives aren\u2019t real money. They can\u2019t be swapped back, sold or moved to another account.'))),
        h('li', icon('shield', 22), h('div', h('b', 'Paid means paid'), h('span', 'Payments are taken by Stripe, who email your receipt. Nothing is added to your account until the payment is confirmed, and your purchases are listed on your account page. A refunded game licence or pack is taken back off the account.'))),
        h('li', icon('user', 22), h('div', h('b', 'Under 18?'), h('span', 'Ask a parent or guardian before you buy anything.'))),
        h('li', icon('fist', 22), h('div', h('b', 'Always optional'), h('span', 'Everything in the story can be earned by playing. You never have to buy cash or lives.'))),
        h('li', icon('chat', 22), h('div', h('b', 'Need a hand?'), h('span', 'Post in Bug Reports and we\u2019ll sort it out.'))),
      ),
    )),
  );
  return { el, meta: { title: 'Store', description: 'Play the 2D game free, then get Hard Graft 3D and Online, and in-game cash and lives for your account.' } };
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
    buyButton(p.id, `Buy for ${gbp(p.pricePence)}`, `${p.name}, ${gbp(p.pricePence)}`),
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
      const [o] = await select<{ status: string }>('orders', `select=status&id=eq.${id}`).catch(() => []);
      if (o?.status === 'paid') return say(h('b', 'Payment confirmed. '), 'It\u2019s on your account now, and Stripe has emailed your receipt. If it was the game, log in on any device and press Play.');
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
