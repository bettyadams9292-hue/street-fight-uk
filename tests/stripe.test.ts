/**
 * The payment server's pure parts (api/_lib/stripe.js): Stripe's webhook signature check and what each Stripe
 * event means for an order. No Stripe account or network needed. The database side of orders is in
 * tests/platformDb.test.ts.
 */
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
// @ts-ignore: a plain .js server module, no type declarations
import { paidPence, planEvent, productTitle, reusable, stripeForm, TAX_CODE, verifyStripeSignature } from '../api/_lib/stripe.js';

let passed = 0;
function ok(name: string, fn: () => void): void {
  fn();
  passed++;
  console.log(`  ok   ${name}`);
}

const secret = 'whsec_test_secret';
const body = JSON.stringify({ id: 'evt_1', type: 'checkout.session.completed' });
const sign = (t: number, payload = body, key = secret) => createHmac('sha256', key).update(`${t}.${payload}`).digest('hex');
const now = 1_800_000_000;

ok('a correctly signed, fresh webhook is accepted', () => {
  assert.equal(verifyStripeSignature(body, `t=${now},v1=${sign(now)}`, secret, 300, now), true);
  // Stripe may send more than one v1 while rotating secrets.
  assert.equal(verifyStripeSignature(body, `t=${now},v1=${'0'.repeat(64)},v1=${sign(now)}`, secret, 300, now), true);
});

ok('a tampered body, a wrong secret or a missing signature is refused', () => {
  assert.equal(verifyStripeSignature(body.replace('evt_1', 'evt_2'), `t=${now},v1=${sign(now)}`, secret, 300, now), false);
  assert.equal(verifyStripeSignature(body, `t=${now},v1=${sign(now, body, 'whsec_other')}`, secret, 300, now), false);
  assert.equal(verifyStripeSignature(body, '', secret, 300, now), false);
  assert.equal(verifyStripeSignature(body, `t=${now}`, secret, 300, now), false);
  assert.equal(verifyStripeSignature(body, `t=${now},v1=zz`, secret, 300, now), false);
  assert.equal(verifyStripeSignature(body, `t=${now},v1=${sign(now)}`, '', 300, now), false);
});

ok('an old signature (a replayed request) is refused', () => {
  const then = now - 301;
  assert.equal(verifyStripeSignature(body, `t=${then},v1=${sign(then)}`, secret, 300, now), false);
});

const session = (extra: Record<string, unknown> = {}) => ({ id: 'cs_1', payment_status: 'paid', amount_total: 1499, payment_intent: 'pi_1', metadata: { order_id: 'f77d727a-7ca9-405d-a1a9-06ea90290f46' }, ...extra });

ok('a paid Checkout session fulfils its order, with the amount Stripe took', () => {
  assert.deepEqual(planEvent({ type: 'checkout.session.completed', data: { object: session() } }),
    { action: 'fulfil', orderId: 'f77d727a-7ca9-405d-a1a9-06ea90290f46', amount: 1499, paymentRef: 'pi_1' });
  assert.equal(planEvent({ type: 'checkout.session.async_payment_succeeded', data: { object: session({ payment_status: 'paid' }) } }).action, 'fulfil');
});

ok('a session that isn\u2019t paid yet waits; one with no order is ignored', () => {
  assert.equal(planEvent({ type: 'checkout.session.completed', data: { object: session({ payment_status: 'unpaid' }) } }).action, 'wait');
  assert.equal(planEvent({ type: 'checkout.session.completed', data: { object: session({ metadata: {} }) } }).action, 'ignore');
});

ok('expired and failed sessions fail their order', () => {
  assert.deepEqual(planEvent({ type: 'checkout.session.expired', data: { object: session() } }), { action: 'fail', orderId: 'f77d727a-7ca9-405d-a1a9-06ea90290f46', reason: 'checkout.session.expired' });
  assert.equal(planEvent({ type: 'checkout.session.async_payment_failed', data: { object: session() } }).action, 'fail');
});

ok('a full refund or a lost dispute refunds; a partial refund is flagged for an admin; a won dispute changes nothing', () => {
  assert.deepEqual(planEvent({ type: 'charge.refunded', data: { object: { refunded: true, payment_intent: 'pi_1' } } }), { action: 'refund', paymentRef: 'pi_1' });
  assert.equal(planEvent({ type: 'charge.refunded', data: { object: { refunded: false, amount_refunded: 500, amount: 999, payment_intent: 'pi_1' } } }).action, 'flag');
  assert.equal(planEvent({ type: 'charge.dispute.closed', data: { object: { status: 'lost', payment_intent: 'pi_1' } } }).action, 'refund');
  assert.equal(planEvent({ type: 'charge.dispute.closed', data: { object: { status: 'won', payment_intent: 'pi_1' } } }).action, 'ignore');
});

ok('a session whose order id isn\u2019t a real order id is ignored, not retried for ever', () => {
  for (const type of ['checkout.session.completed', 'checkout.session.expired'])
    assert.equal(planEvent({ type, data: { object: session({ metadata: { order_id: 'diagnostic-not-an-order' } }) } }).action, 'ignore');
});

ok('every product has a title and the Managed Payments tax code', () => {
  assert.equal(TAX_CODE, 'txcd_10201003');
  for (const id of ['game-licence', 'game-gift', 'cash-10k', 'cash-25k', 'cash-50k', 'cash-100k', 'cash-250k', 'lives-1', 'lives-3', 'lives-5', 'lives-12'])
    assert.match(productTitle(id), /^Hard Graft: \S/);
});

ok('anything else is ignored', () => {
  assert.equal(planEvent({ type: 'customer.created', data: { object: {} } }).action, 'ignore');
  assert.equal(planEvent(null).action, 'ignore');
});

ok('Checkout parameters are form-encoded the way Stripe reads them', () => {
  assert.equal(stripeForm({ mode: 'payment', metadata: { order_id: 'a b' }, line_items: { 0: { quantity: 1 } }, skip: null }),
    'mode=payment&metadata%5Border_id%5D=a%20b&line_items%5B0%5D%5Bquantity%5D=1');
});

ok('the amount checked is what the goods cost in pounds, before tax added on top and whatever currency was paid in', () => {
  assert.equal(paidPence({ currency: 'gbp', amount_subtotal: 999, amount_total: 999 }), 999);
  // Tax added on top (the account's default if a price says nothing): the goods were still £9.99.
  assert.equal(paidPence({ currency: 'gbp', amount_subtotal: 999, amount_total: 1199 }), 999);
  // Adaptive Pricing (always on with Managed Payments): paid in euros, our own amounts kept alongside.
  assert.equal(paidPence({ currency: 'eur', amount_subtotal: 1180, amount_total: 1180, currency_conversion: { source_currency: 'gbp', amount_subtotal: 999, amount_total: 999 } }), 999);
  assert.equal(paidPence({ currency: 'usd', amount_subtotal: 999, amount_total: 999 }), null);
  assert.equal(paidPence({ amount_total: 999 }), 999);
  assert.equal(planEvent({ type: 'checkout.session.completed', data: { object: session({ amount_subtotal: 1499, amount_total: 1799 }) } }).amount, 1499);
});

ok('an open checkout is only reused while Stripe still has it open, unpaid, at today\u2019s price', () => {
  const open = { status: 'open', payment_status: 'unpaid', url: 'https://checkout.stripe.test/x', currency: 'gbp', amount_subtotal: 999 };
  assert.equal(reusable(open, 999), true);
  assert.equal(reusable({ ...open, status: 'expired' }, 999), false);
  assert.equal(reusable({ ...open, status: 'complete', payment_status: 'paid' }, 999), false);
  assert.equal(reusable(open, 1299), false);
  assert.equal(reusable(null, 999), false);
});

console.log(`\n${passed} payment server checks passed`);
await import('./purchaseFlow');
