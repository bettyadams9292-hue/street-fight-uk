// POST /api/stripe-webhook: Stripe tells us what happened to a payment. The signature is checked against the raw
// body before anything else; then the database does the work, once per Stripe event id (fulfil_order, fail_order
// and refund_order record the event and ignore a repeat). A 5xx makes Stripe retry, which is safe for that reason.
// This is the only way an order becomes paid. docs/PLATFORM.md, Store and payments.
import { readBody, reply, serviceRpc, serviceSelect, settings } from './_lib/server.js';
import { planEvent, verifyStripeSignature } from './_lib/stripe.js';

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
      // A guest purchase returns the licence code for us to email; accounts are required for now, so there's
      // nothing to send (docs/PLATFORM.md: buying before signing up needs an email service first).
      return reply(res, 200, { received: true, result: r?.licence ?? (r?.duplicate ? 'duplicate' : 'done') });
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
    return reply(res, 200, { received: true, ignored: plan.reason });
  } catch {
    // Stripe retries; the database ignores an event it has already handled.
    return reply(res, 500, { error: 'not_processed' });
  }
}
