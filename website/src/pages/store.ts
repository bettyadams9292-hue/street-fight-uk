/** The Store: in-game £ and lives. Laid out and priced, but nothing is sold until checkout is built. */
import { gbp, inGame, PRODUCTS, SALES_OPEN, type Product } from '../data/store.js';
import { h, icon, toast } from '../lib/dom.js';
import type { Page } from '../lib/router.js';
import { pageHead } from './shared.js';
import { bundleArt } from './storeArt.js';

export function storePage(): Page {
  const cash = PRODUCTS.filter((p) => p.kind === 'cash');
  const lives = PRODUCTS.filter((p) => p.kind === 'lives');
  const el = h('div',
    pageHead('Store', 'Top up your in-game cash, and your lives once they arrive.', 4),
    SALES_OPEN ? null : h('div.wrap', h('div.note', { role: 'note' },
      h('p', h('b', 'The Store isn\u2019t open yet. '), 'You can\u2019t buy anything yet and we won\u2019t ask for your payment details. Packs and prices may still change. It opens alongside player accounts, so anything you buy will follow you to every device you play on.'))),
    h('section.sec', { 'aria-labelledby': 'cash-title' }, h('div.wrap',
      h('div.sec-head',
        h('div', h('h2.h-sec', { id: 'cash-title' }, 'In-game cash'), h('p.muted', { style: { marginTop: '14px' } }, 'Lands in your pocket the next time you load your game.'))),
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
        h('li', icon('lock', 22), h('div', h('b', 'Only for Hard Graft'), h('span', 'In-game cash and lives aren\u2019t real money. They can\u2019t be swapped back, sold or moved to another account.'))),
        h('li', icon('user', 22), h('div', h('b', 'Under 18?'), h('span', 'Ask a parent or guardian before you buy anything.'))),
        h('li', icon('fist', 22), h('div', h('b', 'Always optional'), h('span', 'Everything in the story can be earned by playing. You never have to buy a thing.'))),
        h('li', icon('chat', 22), h('div', h('b', 'Need a hand?'), h('span', 'Once the Store is open, post in Bug Reports and we\u2019ll sort it out.'))),
      ),
    )),
  );
  return { el, meta: { title: 'Store', description: 'In-game cash and lives for Hard Graft. The Store opens when player accounts do.' } };
}

function card(p: Product): HTMLElement {
  const big = p.kind === 'cash' ? inGame(p.amount) : String(p.amount);
  const unit = p.kind === 'cash' ? 'in-game' : p.amount === 1 ? 'life' : 'lives';
  const buy = SALES_OPEN
    ? h('button.btn.red', { type: 'button', on: { click: () => toast('Checkout isn\u2019t connected yet.') } }, `Buy for ${gbp(p.pricePence)}`)
    : h('button.btn.store-buy', { type: 'button', 'aria-disabled': 'true', 'aria-label': `${p.name}, ${gbp(p.pricePence)}: coming soon`, on: { click: () => toast('The Store opens with player accounts. Nothing has been charged.') } }, 'Coming soon');
  return h(`li.product${p.highlight ? '.is-pick' : ''}`, { 'data-kind': p.kind },
    p.highlight ? h('span.product-pick', 'Our pick') : null,
    bundleArt(p.id),
    h('h3', p.name),
    h('p.product-amount', h('b', big), h('span', unit)),
    p.bonus ? h('p.product-bonus', `+ ${inGame(p.bonus)} extra`) : null,
    h('p.product-note', p.note),
    h('p.product-price', gbp(p.pricePence)),
    buy,
  );
}
