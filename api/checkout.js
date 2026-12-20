// POST /api/checkout { product } with the buyer's session token: makes the order in the database (which sets the
// price and refuses while payments are off) and opens a Stripe Checkout page for it. Nothing is paid here: an
// order only becomes paid when Stripe's signed webhook says so (api/stripe-webhook.js). docs/PLATFORM.md.
import { caller, readBody, reply, serviceRpc, settings } from './_lib/server.js';
import { createCheckoutSession, TAX_CODE, productTitle } from './_lib/stripe.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return reply(res, 405, { error: 'method_not_allowed' });
  const s = settings();
  if (!s.paymentsOn) return reply(res, 503, { error: 'payments_disabled', message: 'Online purchases aren\u2019t open yet. Nothing has been charged.' });
  if (!s.supabaseUrl || !s.serviceKey || !s.stripeKey) return reply(res, 503, { error: 'not_configured', message: 'Payments aren\u2019t set up yet. Nothing has been charged.' });

  const who = await caller(s, req).catch(() => null);
  if (!who) return reply(res, 401, { error: 'sign_in', message: 'Log in (or make a free account) to buy.' });
  if (!who.verified) return reply(res, 403, { error: 'email_not_verified', message: 'Verify your email first.' });

  let product = '';
  try {
    product = String(JSON.parse((await readBody(req)) || '{}').product ?? '');
  } catch {
    return reply(res, 400, { error: 'bad_request' });
  }
  if (!/^[a-z0-9-]{2,40}$/.test(product)) return reply(res, 400, { error: 'bad_request' });

  let order;
  try {
    order = await serviceRpc(s, 'create_order', { p_user: who.id, p_email: who.email, p_product: product, p_quantity: 1 });
  } catch (e) {
    const code = String(e.code ?? e.message);
    const known = { payments_disabled: 503, product_unavailable: 404, already_owned: 409, account_restricted: 403, account_required: 401 };
    const hit = Object.keys(known).find((k) => code.includes(k));
    return reply(res, hit ? known[hit] : 500, { error: hit ?? 'order_failed' });
  }

  let session;
  try {
    session = await createCheckoutSession(s.stripeKey, {
      mode: 'payment',
      client_reference_id: order.id,
      customer_email: who.email,
      metadata: { order_id: order.id },
      payment_intent_data: { metadata: { order_id: order.id } },
      line_items: { 0: { quantity: 1, price_data: { currency: 'gbp', unit_amount: order.amount_pence, product_data: { name: productTitle(product), tax_code: TAX_CODE } } } },
      success_url: `${s.siteUrl}/store/thanks?order=${order.id}`,
      cancel_url: `${s.siteUrl}/store`,
    });
    await serviceRpc(s, 'attach_checkout_session', { p_order: order.id, p_session: session.id });
  } catch {
    return reply(res, 502, { error: 'checkout_failed', message: 'We couldn\u2019t open the checkout. Nothing has been charged. Try again in a minute.' });
  }
  return reply(res, 200, { url: session.url, order: order.id });
}
