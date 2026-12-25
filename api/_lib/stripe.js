// Stripe, without the Stripe package: the webhook signature check, what each event means for an order, and the
// one API call we make (a Checkout session). Pure where it can be, so tests/stripe.test.ts can try it without Stripe.
// docs/PLATFORM.md, Store and payments.
import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Stripe's tax code for what we sell. The account uses Managed Payments (Stripe is the seller of record and handles
 * VAT), which refuses a line item without an eligible code. Chosen by the owner (20 Dec 2026): Video Games, streamed,
 * non-subscription, limited rights, for the licence and the cash and lives packs alike.
 */
export const TAX_CODE = 'txcd_10201003';

const TITLES = {
  'game-licence': 'Hard Graft: the full game',
  'game-gift': 'Hard Graft: the full game, for a friend (a code to give them)',
  'cash-10k': 'Hard Graft: Head start (\u00a310,000 in-game cash)',
  'cash-25k': 'Hard Graft: Launderette money (\u00a325,000 in-game cash)',
  'cash-50k': 'Hard Graft: Chippy money (\u00a355,000 in-game cash)',
  'cash-100k': 'Hard Graft: High Street money (\u00a3115,000 in-game cash)',
  'cash-250k': 'Hard Graft: Own the lot (\u00a3300,000 in-game cash)',
  // Off sale since migration 14; kept for a checkout already open.
  'cash-150k': 'Hard Graft: Cash in hand (in-game cash)',
  'cash-500k': 'Hard Graft: The big earner (in-game cash)',
  'lives-1': 'Hard Graft: One more go (1 life)',
  'lives-3': 'Hard Graft: Best of three (3 lives)',
  'lives-5': 'Hard Graft: Boss fight (5 lives)',
  'lives-12': 'Hard Graft: Big night out (12 lives)',
};
/** What the buyer sees on Stripe's page and their receipt. */
export const productTitle = (id) => TITLES[id] ?? `Hard Graft: ${id}`;

/**
 * What Stripe took for the goods, in pence of our own currency, before any tax added on top: the figure the order's
 * price is checked against. Managed Payments always has Adaptive Pricing on, so a buyer abroad may pay in their own
 * currency: then `currency_conversion` holds the amounts in ours. Tax is inclusive (we send `tax_behavior`), so the
 * subtotal and the total agree; the subtotal also holds if the account's default ever adds tax on top. null if
 * the session isn't in pounds at all, which fails the check.
 */
export function paidPence(o) {
  const conv = o?.currency_conversion;
  const currency = String(conv?.source_currency ?? o?.currency ?? 'gbp').toLowerCase();
  if (currency !== 'gbp') return null;
  const src = conv ?? o ?? {};
  const v = src.amount_subtotal ?? src.amount_total;
  return Number.isInteger(v) ? v : null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Is this webhook really from Stripe? Stripe signs `${timestamp}.${raw body}` with the endpoint's secret
 * (HMAC-SHA256) and sends `Stripe-Signature: t=…,v1=…[,v1=…]`. Rejects anything older than `tolerance` seconds,
 * so a captured request can't be replayed later.
 */
export function verifyStripeSignature(rawBody, header, secret, tolerance = 300, now = Math.floor(Date.now() / 1000)) {
  if (!rawBody || !header || !secret) return false;
  const parts = String(header).split(',').map((p) => p.trim().split('='));
  const t = Number(parts.find(([k]) => k === 't')?.[1]);
  const sigs = parts.filter(([k]) => k === 'v1').map(([, v]) => v);
  if (!Number.isFinite(t) || !sigs.length || Math.abs(now - t) > tolerance) return false;
  const expected = createHmac('sha256', secret).update(`${t}.${rawBody}`, 'utf8').digest();
  return sigs.some((s) => {
    const got = Buffer.from(s, 'hex');
    return got.length === expected.length && timingSafeEqual(got, expected);
  });
}

/**
 * What a (verified) Stripe event asks of us. Only the ones that change an order count; everything else is ignored.
 *   fulfil: a Checkout session that has been paid (straight away, or later for slower methods)
 *   fail:   a session that expired or whose payment failed
 *   refund: a charge refunded in full, or a dispute lost
 *   flag:   a partial refund: noted for an admin, nothing changed
 */
export function planEvent(event) {
  const o = event?.data?.object ?? {};
  switch (event?.type) {
    case 'checkout.session.completed':
      if (o.payment_status !== 'paid') return { action: 'wait', reason: 'payment not complete yet' };
    // falls through: paid at once
    case 'checkout.session.async_payment_succeeded':
      if (!UUID.test(o.metadata?.order_id ?? '')) return { action: 'ignore', reason: 'no order on the session' };
      return { action: 'fulfil', orderId: o.metadata.order_id, amount: paidPence(o), paymentRef: o.payment_intent ?? o.id };
    case 'checkout.session.expired':
    case 'checkout.session.async_payment_failed':
      if (!UUID.test(o.metadata?.order_id ?? '')) return { action: 'ignore', reason: 'no order on the session' };
      return { action: 'fail', orderId: o.metadata.order_id, reason: event.type };
    case 'charge.refunded':
      // A partial refund keeps the purchase: it's noted for an admin to decide (the control centre's Store page,
      // Messages from Stripe), never acted on by itself.
      if (!o.refunded) return { action: 'flag', paymentRef: o.payment_intent, note: `partial refund (${o.amount_refunded ?? '?'} of ${o.amount ?? '?'}p): check by hand` };
      return { action: 'refund', paymentRef: o.payment_intent };
    case 'charge.dispute.closed':
      if (o.status !== 'lost') return { action: 'ignore', reason: `dispute ${o.status}` };
      return { action: 'refund', paymentRef: o.payment_intent };
    default:
      return { action: 'ignore', reason: 'not an event we act on' };
  }
}

/** Form-encode nested values the way Stripe's API wants them (a[b][c]=…). */
export function stripeForm(obj, prefix = '') {
  const out = [];
  for (const [k, v] of Object.entries(obj)) {
    if (v == null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') out.push(stripeForm(v, key));
    else out.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`);
  }
  return out.filter(Boolean).join('&');
}

async function stripe(secretKey, method, path, params, idempotencyKey) {
  const headers = { Authorization: `Bearer ${secretKey}` };
  if (params) headers['Content-Type'] = 'application/x-www-form-urlencoded';
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  const res = await fetch(`https://api.stripe.com/v1/${path}`, { method, headers, body: params ? stripeForm(params) : undefined });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(body?.error?.message ?? `Stripe ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return body;
}

export const createCheckoutSession = (secretKey, params) =>
  stripe(secretKey, 'POST', 'checkout/sessions', params, `order-${params.metadata.order_id}`);

/** A Checkout session as Stripe has it now (status open, complete or expired; its url while open). */
export const getCheckoutSession = (secretKey, id) => stripe(secretKey, 'GET', `checkout/sessions/${encodeURIComponent(id)}`);

/** Close an open Checkout session so it can't be paid any more. Stripe refuses if it has already been paid. */
export const expireCheckoutSession = (secretKey, id) => stripe(secretKey, 'POST', `checkout/sessions/${encodeURIComponent(id)}/expire`, {});

/** Give a payment back in full, once per order however often it's asked (Stripe's idempotency key). */
export const refundPayment = (secretKey, paymentIntent, orderId) =>
  stripe(secretKey, 'POST', 'refunds', { payment_intent: paymentIntent, reason: 'duplicate', metadata: { order_id: orderId } }, `refund-${orderId}`);

/**
 * May someone who clicked Buy again be sent back to the checkout they already opened, instead of a new one?
 * Only if Stripe still has it open, unpaid, for the price the product costs now.
 */
export const reusable = (session, pricePence) =>
  !!session && session.status === 'open' && session.payment_status === 'unpaid' && !!session.url && paidPence(session) === pricePence;
