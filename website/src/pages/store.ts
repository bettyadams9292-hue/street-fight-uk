/** The Store: in-game £ and lives. Laid out and priced, but nothing is sold until checkout is built. */
import { ART } from '../data/content.js';
import { gbp, inGame, PRODUCTS, SALES_OPEN, type Product } from '../data/store.js';
import { h, toast } from '../lib/dom.js';
import type { Page } from '../lib/router.js';
import { pageHead } from './shared.js';

export function storePage(): Page {
  const cash = PRODUCTS.filter((p) => p.kind === 'cash');
  const lives = PRODUCTS.filter((p) => p.kind === 'lives');
  const el = h('div',
    pageHead('Store', 'Top up your in-game cash, and get extra lives for when the game brings them in.', ART.streets[3]),
    SALES_OPEN ? null : h('div.wrap', h('div.preview-note', { role: 'note' },
      h('p', h('b', 'The Store isn\u2019t open yet. '), 'Nothing can be bought and no payment details are taken. Packs and prices aren\u2019t final. It opens with player accounts, so what you buy goes to your account and every device you play on.'))),
    h('section.sec', { 'aria-labelledby': 'cash-title' }, h('div.wrap',
      h('div.sec-head',
        h('div', h('h2.h-sec', { id: 'cash-title' }, 'In-game cash'), h('p.muted', { style: { marginTop: '14px' } }, 'Paid into your pocket the next time you load your game.'))),
      h('ul.store-grid', cash.map(card)),
    )),
    h('section.sec', { 'aria-labelledby': 'lives-title' }, h('div.wrap',
      h('div.sec-head',
        h('div', h('h2.h-sec', { id: 'lives-title' }, 'Lives'), h('p.muted', { style: { marginTop: '14px' } }, 'Lives come to Hard Graft in a future update. When they do, you\u2019ll have a limited number, and these top you up.'))),
      h('ul.store-grid.lives', lives.map(card)),
    )),
    h('section.sec', { 'aria-labelledby': 'terms-title' }, h('div.wrap',
      h('h2.h-sub', { id: 'terms-title', style: { marginBottom: '24px' } }, 'Before you buy'),
      h('ul.terms',
        h('li', h('b', 'Prices are in pounds sterling and include VAT.')),
        h('li', h('b', 'In-game cash and lives only work in Hard Graft.'), ' They aren\u2019t real money and can\u2019t be swapped back, sold or moved to another account.'),
        h('li', h('b', 'Under 18?'), ' Ask a parent or guardian before you buy anything.'),
        h('li', h('b', 'Something gone wrong with an order?'), ' Once the Store opens, post in Bug Reports or contact us and we\u2019ll put it right.'),
        h('li', h('b', 'You don\u2019t have to buy anything.'), ' Everything in the story can be earned by playing.'),
      ),
    )),
  );
  return { el, meta: { title: 'Store', description: 'Top up your in-game cash and lives in Hard Graft. The Store opens with player accounts.' } };
}

function card(p: Product): HTMLElement {
  const big = p.kind === 'cash' ? inGame(p.amount) : String(p.amount);
  const unit = p.kind === 'cash' ? 'in-game' : p.amount === 1 ? 'life' : 'lives';
  const buy = SALES_OPEN
    ? h('button.btn.red', { type: 'button', on: { click: () => toast('Checkout isn\u2019t connected yet.') } }, `Buy for ${gbp(p.pricePence)}`)
    : h('button.btn.store-buy', { type: 'button', 'aria-disabled': 'true', 'aria-label': `${p.name}, ${gbp(p.pricePence)}: coming soon`, on: { click: () => toast('The Store opens with player accounts. Nothing has been charged.') } }, 'Coming soon');
  return h(`li.product${p.highlight ? '.is-pick' : ''}`, { 'data-kind': p.kind },
    p.highlight ? h('span.product-pick', 'Our pick') : null,
    h('h3', p.name),
    h('p.product-amount', h('b', big), h('span', unit)),
    p.bonus ? h('p.product-bonus', `+ ${inGame(p.bonus)} extra`) : null,
    h('p.product-note', p.note),
    h('p.product-price', gbp(p.pricePence)),
    buy,
  );
}
