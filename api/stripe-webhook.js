// POST /api/stripe-webhook: Stripe tells us what happened to a payment. The signature is checked against the raw
// body before anything else; then the database does the work, once per Stripe event id (fulfil_order, fail_order
// and refund_order record the event and ignore a repeat). A 5xx makes Stripe retry, which is safe for that reason.
// This is the only way an order becomes paid. docs/PLATFORM.md, Store and payments.
import { readBody, reply, serviceRpc, serviceSelect, settings } from './_lib/server.js';
import { planEvent, refundPayment, verifyStripeSignature } from './_lib/stripe.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return reply(res, 405, { error: 'method_not_allowed' });
  const s = settings();
  if (!s.webhookSecret || !s.supabaseUrl || !s.serviceKey) return reply(res, 503, { error: 'not_configured' });

  const raw = await readBody(req);
  if (!verifyStripeSignature(raw, req.headers['stripe-signature'], s.webhookSecret)) return reply(res, 400, { error: 'bad_signature' });

  let event;
  try {
    event = JSON.parse(raw);
  } catch {
    return reply(res, 400, { error: 'bad_body' });
  }
  const plan = planEvent(event);
  try {
    if (plan.action === 'fulfil') {
      const r = await serviceRpc(s, 'fulfil_order', {
        p_event_id: event.id, p_event_type: event.type, p_order: plan.orderId, p_amount_pence: plan.amount, p_payment_ref: plan.paymentRef,
        p_payload: { id: event.id, type: event.type, session: event.data?.object?.id ?? null },
      });
      // Paid twice for the game (two checkouts open at once, migration 12): the database made no second licence,
      // so the money goes straight back. Stripe's idempotency key makes this once per order, however often a
      // retry asks; a failure here returns 500 and Stripe sends the event again. The refund's own charge.refunded
      // event then marks the order refunded (refund_order), which touches no licence: it made none.
      if (r?.refund_due) {
        if (!s.stripeKey || !r.payment_ref) return reply(res, 500, { error: 'refund_pending' });
        await refundPayment(s.stripeKey, r.payment_ref, plan.orderId);
        return reply(res, 200, { received: true, result: 'refunded: already owned' });
      }
      // A guest purchase returns the licence code for us to email; accounts are required for now, so there's
      // nothing to send (docs/PLATFORM.md: buying before signing up needs an email service first).
      return reply(res, 200, { received: true, result: r?.licence ?? (r?.duplicate ? 'duplicate' : r?.error ?? 'done') });
    }
    if (plan.action === 'fail') {
      await serviceRpc(s, 'fail_order', { p_event_id: event.id, p_event_type: event.type, p_order: plan.orderId, p_reason: plan.reason });
      return reply(res, 200, { received: true });
    }
    if (plan.action === 'refund') {
      const [order] = await serviceSelect(s, 'orders', `select=id&provider_payment_ref=eq.${encodeURIComponent(plan.paymentRef ?? '')}&limit=1`);
      if (!order) return reply(res, 200, { received: true, result: 'no matching order' });
      await serviceRpc(s, 'refund_order', { p_event_id: event.id, p_event_type: event.type, p_order: order.id });
      return reply(res, 200, { received: true });
    }
    if (plan.action === 'flag') {
      // Migration 12's note_payment_event; before it's applied the note is just not kept.
      await serviceRpc(s, 'note_payment_event', { p_event_id: event.id, p_event_type: event.type, p_payment_ref: plan.paymentRef ?? '', p_note: plan.note }).catch(() => null);
      return reply(res, 200, { received: true, flagged: plan.note });
    }
    return reply(res, 200, { received: true, ignored: plan.reason });
  } catch {
    // Stripe retries; the database ignores an event it has already handled.
    return reply(res, 500, { error: 'not_processed' });
  }
}
