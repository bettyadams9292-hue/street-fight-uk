// POST /api/checkout { product } with the buyer's session token: makes the order in the database (which sets the
// price and refuses while payments are off) and opens a Stripe Checkout page for it. Nothing is paid here: an
// order only becomes paid when Stripe's signed webhook says so (api/stripe-webhook.js). docs/PLATFORM.md.
//
// One purchase, one order: pressing Buy again sends you back to the checkout you already have open (if Stripe still
// has it open, for today's price); any other checkout left waiting for that product is closed on Stripe and its
// order cancelled; and an order whose checkout never opened is cancelled at once. Before migration 12
// (pending_orders_for, cancel_order) is applied those steps are skipped and it works as it did.
import { caller, readBody, reply, serviceRpc, settings } from './_lib/server.js';
import { createCheckoutSession, expireCheckoutSession, getCheckoutSession, productTitle, reusable, TAX_CODE } from './_lib/stripe.js';

/**
 * Where Stripe sends people back: the address they bought on, so they're still logged in there (a login is kept
 * per address). Only our own addresses; anything else goes to SITE_URL, or the live site.
 */
export function returnSite(host, fallback) {
  const h = String(host ?? '').toLowerCase();
  if (/^(www\.)?hardgraftuk\.co\.uk$/.test(h) || /^street-fight-uk[a-z0-9-]*\.vercel\.app$/.test(h)) return `https://${h}`;
  return fallback || 'https://hardgraftuk.co.uk';
}

/** Close what's left of earlier checkouts for this product; reuse the newest if it's still good. */
export async function tidyEarlier(s, userId, product, pricePence, skip) {
  const pending = await serviceRpc(s, 'pending_orders_for', { p_user: userId, p_product: product }).catch(() => null);
  if (!Array.isArray(pending)) return null;
  let reuse = null;
  for (const o of pending) {
    if (o.id === skip) continue;
    if (o.provider_session_id) {
      const sess = await getCheckoutSession(s.stripeKey, o.provider_session_id).catch(() => null);
      if (!reuse && o.amount_pence === pricePence && reusable(sess, pricePence)) {
        reuse = { url: sess.url, order: o.id };
        continue;
      }
      if (sess?.status === 'complete') continue; // paid or paying: the webhook settles it
      if (sess?.status === 'open') {
        const closed = await expireCheckoutSession(s.stripeKey, o.provider_session_id).then(() => true, () => false);
        if (!closed) continue; // couldn't close it (it may be being paid): leave it to the webhook
      }
    }
    await serviceRpc(s, 'cancel_order', { p_order: o.id, p_reason: o.provider_session_id ? 'superseded' : 'checkout not opened' }).catch(() => null);
  }
  return reuse;
}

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
    const message = hit === 'already_owned' ? 'You already own Hard Graft. It\u2019s on your account.' : undefined;
    return reply(res, hit ? known[hit] : 500, { error: hit ?? 'order_failed', message });
  }

  // The order just made has passed every check (payments on, product on sale, not owned). If an earlier checkout
  // for the same thing is still open, send them back to that one and drop the new order; otherwise close the rest.
  const earlier = await tidyEarlier(s, who.id, product, order.amount_pence, order.id);
  if (earlier) {
    await serviceRpc(s, 'cancel_order', { p_order: order.id, p_reason: 'reused an open checkout' }).catch(() => null);
    return reply(res, 200, { url: earlier.url, order: earlier.order, reused: true });
  }

  const site = returnSite(req.headers['x-forwarded-host'] ?? req.headers.host, process.env.SITE_URL ? s.siteUrl : '');
  let session;
  try {
    session = await createCheckoutSession(s.stripeKey, {
      mode: 'payment',
      client_reference_id: order.id,
      customer_email: who.email,
      metadata: { order_id: order.id },
      payment_intent_data: { metadata: { order_id: order.id } },
      line_items: { 0: { quantity: 1, price_data: { currency: 'gbp', unit_amount: order.amount_pence, tax_behavior: 'inclusive', product_data: { name: productTitle(product), tax_code: TAX_CODE } } } },
      success_url: `${site}/store/thanks?order=${order.id}`,
      cancel_url: `${site}/store?checkout=cancelled`,
    });
    await serviceRpc(s, 'attach_checkout_session', { p_order: order.id, p_session: session.id });
  } catch {
    // Nothing was paid; don't leave a pending order behind to show in anyone's history.
    if (!session) await serviceRpc(s, 'cancel_order', { p_order: order.id, p_reason: 'checkout not opened' }).catch(() => null);
    return reply(res, 502, { error: 'checkout_failed', message: 'We couldn\u2019t open the checkout. Nothing has been charged. Try again in a minute.' });
  }
  return reply(res, 200, { url: session.url, order: order.id });
}
