// Stripe, without the Stripe package: the webhook signature check, what each event means for an order, and the
// one API call we make (a Checkout session). Pure where it can be, so tests/stripe.test.ts can try it without Stripe.
// docs/PLATFORM.md, Store and payments.
import { createHmac, timingSafeEqual } from 'node:crypto';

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
 */
export function planEvent(event) {
  const o = event?.data?.object ?? {};
  switch (event?.type) {
    case 'checkout.session.completed':
      if (o.payment_status !== 'paid') return { action: 'wait', reason: 'payment not complete yet' };
    // falls through: paid at once
    case 'checkout.session.async_payment_succeeded':
      if (!o.metadata?.order_id) return { action: 'ignore', reason: 'no order on the session' };
      return { action: 'fulfil', orderId: o.metadata.order_id, amount: o.amount_total, paymentRef: o.payment_intent ?? o.id };
    case 'checkout.session.expired':
    case 'checkout.session.async_payment_failed':
      if (!o.metadata?.order_id) return { action: 'ignore', reason: 'no order on the session' };
      return { action: 'fail', orderId: o.metadata.order_id, reason: event.type };
    case 'charge.refunded':
      if (!o.refunded) return { action: 'ignore', reason: 'partial refund: handle by hand' };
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

export async function createCheckoutSession(secretKey, params) {
  const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${secretKey}`, 'Content-Type': 'application/x-www-form-urlencoded', 'Idempotency-Key': `order-${params.metadata.order_id}` },
    body: stripeForm(params),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body?.error?.message ?? `Stripe ${res.status}`);
  return body;
}
