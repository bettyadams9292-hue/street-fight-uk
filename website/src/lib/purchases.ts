/**
 * Your account's purchase history, worked out from the orders the database lets you read (your own). Pure, so
 * tests/stripe.test.ts can check it without a browser.
 *
 * One line per purchase: every press of Buy opens a checkout and makes an order, so only orders that were paid
 * (or paid and then refunded) are purchases. A checkout that was left, closed or replaced never charged anyone
 * and isn't shown. An order is listed once, however the rows arrive.
 */
import { GAME_GIFT, GAME_LICENCE, PRODUCTS, RETIRED } from '../data/store.js';

export interface OrderRow {
  id: string;
  product_id: string;
  status: string;
  amount_pence: number;
  created_at: string;
  paid_at?: string | null;
  refunded_at?: string | null;
  failure_reason?: string | null;
}

export interface Purchase {
  id: string;
  /** What was bought, in words. */
  title: string;
  /** e.g. "£9.99". */
  price: string;
  /** The day it was paid (ISO date), or ordered if that's all there is. */
  day: string;
  /** Paid, Refunded, or Paid twice: refunded. */
  status: string;
  /** What it gave: the licence, or what the pack added. */
  gave: string;
}

/** The columns the account page asks for, and only purchases. */
export const PURCHASE_QUERY = 'select=id,product_id,status,amount_pence,created_at,paid_at,refunded_at,failure_reason&status=in.(paid,refunded)&order=created_at.desc&limit=50';

const pounds = (pence: number) => `\u00a3${(pence / 100).toFixed(2)}`;

function titleOf(id: string): string {
  if (id === GAME_LICENCE.id) return 'Hard Graft: the full game';
  if (id === GAME_GIFT.id) return 'Hard Graft, for a friend';
  const p = [...PRODUCTS, ...RETIRED].find((x) => x.id === id);
  return p ? `${p.name} (${p.kind === 'cash' ? 'in-game cash' : p.amount === 1 ? '1 life' : `${p.amount} lives`})` : id;
}

function gaveOf(o: OrderRow, licenceHint: string | null): string {
  const p = [...PRODUCTS, ...RETIRED].find((x) => x.id === o.product_id);
  if (o.product_id === GAME_LICENCE.id) {
    if (o.status === 'refunded') return 'The licence was cancelled with the refund.';
    if (o.failure_reason?.startsWith('refund_due')) return 'You already owned the game, so this payment is being given back.';
    return licenceHint ? `Your game licence, ending ${licenceHint}` : 'Your game licence';
  }
  if (o.product_id === GAME_GIFT.id) return o.status === 'refunded' ? 'The code was cancelled with the refund.' : 'A code to give to a friend';
  if (!p) return '';
  const what = p.kind === 'cash' ? `\u00a3${(p.amount + (p.bonus ?? 0)).toLocaleString('en-GB')} in-game cash` : `${p.amount} ${p.amount === 1 ? 'life' : 'lives'}`;
  return o.status === 'refunded' ? `${what}, taken back with the refund` : `${what} added to your account`;
}

export function purchases(rows: OrderRow[], licenceHint: string | null = null): Purchase[] {
  const seen = new Set<string>();
  const out: Purchase[] = [];
  for (const o of rows) {
    if (seen.has(o.id) || (o.status !== 'paid' && o.status !== 'refunded')) continue;
    seen.add(o.id);
    const twice = o.failure_reason?.startsWith('refund_due') ?? false;
    out.push({
      id: o.id,
      title: titleOf(o.product_id),
      price: pounds(o.amount_pence),
      day: (o.paid_at ?? o.created_at).slice(0, 10),
      status: o.status === 'refunded' ? 'Refunded' : twice ? 'Paid twice: refunded' : 'Paid',
      gave: gaveOf(o, licenceHint),
    });
  }
  return out;
}
