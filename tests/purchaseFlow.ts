/**
 * A purchase from end to end, run by tests/stripe.test.ts: the real server functions (api/checkout.js and
 * api/stripe-webhook.js) against the real database (every migration, on the embedded Postgres of
 * tests/platform/db.ts), with a stand-in for Supabase's REST API and for Stripe. Stripe's events are sent in the
 * order Stripe really sends them for a card payment through Checkout, signed with a secret made up here, with
 * retries. What it holds to: one purchase is one paid order, one licence and one line in Your account.
 *
 * REPRO=1 prints the counts instead of checking them, so the same clicks can be run against older code.
 */
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { service, TestDb, user } from './platform/db';
// @ts-ignore: plain .js server modules
import checkout from '../api/checkout.js';
// @ts-ignore
import webhook from '../api/stripe-webhook.js';
import { purchases, type OrderRow } from '../website/src/lib/purchases';

const REPRO = process.env.REPRO === '1';
const DB_URL = 'http://db.test';
const SECRET = 'whsec_made_up_for_this_test';
Object.assign(process.env, {
  PAYMENTS_ENABLED: 'true', SUPABASE_URL: DB_URL, SUPABASE_SERVICE_ROLE_KEY: 'service-test', STRIPE_SECRET_KEY: 'sk_test_fake',
  STRIPE_WEBHOOK_SECRET: SECRET,
});

let passed = 0;
async function ok(name: string, fn: () => Promise<void>): Promise<void> {
  await fn();
  passed++;
  console.log(`  ok   ${name}`);
}

const db = await TestDb.create();
await db.sql(`update app_settings set value = 'true' where key = 'payments_enabled'`);
await db.sql(`update products set active = true, price_pence = 999 where id = 'game-licence'`);
await db.sql(`update products set active = true where id = 'cash-10k'`);

// ------------------------------------------------------------------------------------------- Supabase stand-in
const ARG_TYPES: Record<string, string> = {
  p_user: 'uuid', p_email: 'text', p_product: 'text', p_quantity: 'int', p_order: 'uuid', p_session: 'text', p_event_id: 'text',
  p_event_type: 'text', p_amount_pence: 'int', p_payment_ref: 'text', p_payload: 'jsonb', p_reason: 'text',
};
/** Functions to pretend aren't there (as before migration 12 is applied). */
const missing = new Set<string>();

async function rpc(fn: string, args: Record<string, unknown>): Promise<{ status: number; body: string }> {
  const [proc] = await db.sql<{ retset: boolean; rettype: string }>(
    `select proretset retset, prorettype::regtype::text rettype from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and proname = $1`, [fn]);
  if (!proc || missing.has(fn)) return { status: 404, body: JSON.stringify({ code: 'PGRST202', message: `Could not find the function public.${fn}` }) };
  const names = Object.keys(args);
  const call = `public.${fn}(${names.map((k, i) => `${k} => $${i + 1}::${ARG_TYPES[k] ?? 'text'}`).join(', ')})`;
  const vals = names.map((k) => (ARG_TYPES[k] === 'jsonb' && args[k] != null ? JSON.stringify(args[k]) : args[k]));
  try {
    if (proc.retset) {
      const v = await db.one(service, `select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) from ${call} t`, vals);
      return { status: 200, body: JSON.stringify(v) };
    }
    if (proc.rettype === 'void') {
      await db.as(service, `select ${call}`, vals);
      return { status: 204, body: '' };
    }
    return { status: 200, body: JSON.stringify(await db.one(service, `select to_jsonb(${call})`, vals)) };
  } catch (e) {
    return { status: 400, body: JSON.stringify({ message: (e as Error).message }) };
  }
}

// --------------------------------------------------------------------------------------------- Stripe stand-in
type Session = { id: string; url: string; status: 'open' | 'complete' | 'expired'; payment_status: 'unpaid' | 'paid'; currency: string;
  amount_subtotal: number; amount_total: number; metadata: Record<string, string>; payment_intent: string | null; currency_conversion?: unknown };
const stripe = {
  sessions: new Map<string, Session>(),
  byKey: new Map<string, Session>(),
  refunds: new Map<string, { id: string; payment_intent: string }>(),
  refundCalls: 0,
  /** How many Checkout session requests to refuse, as Stripe did before #235's tax code. */
  refuse: 0,
  /** Tax added on top of the price (Managed Payments' default when a price doesn't say). */
  taxOnTop: 0,
  made: 0,
};
const form = (body: string) => Object.fromEntries(new URLSearchParams(body));

async function fakeFetch(input: string | URL, init: RequestInit = {}): Promise<Response> {
  const url = String(input);
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
  if (url === `${DB_URL}/auth/v1/user`) {
    const id = String((init.headers as Record<string, string>).Authorization).replace('Bearer ', '');
    const [u] = await db.sql(`select id, email, email_confirmed_at from auth.users where id::text = $1`, [id]);
    return u ? json(200, u) : json(401, { message: 'bad token' });
  }
  if (url.startsWith(`${DB_URL}/rest/v1/rpc/`)) {
    const r = await rpc(url.slice(`${DB_URL}/rest/v1/rpc/`.length), JSON.parse(String(init.body ?? '{}')));
    return new Response(r.body || null, { status: r.status });
  }
  if (url.startsWith(`${DB_URL}/rest/v1/orders?`)) {
    const ref = new URL(url).searchParams.get('provider_payment_ref')?.replace(/^eq\./, '') ?? '';
    return json(200, await db.as(service, `select id from orders where provider_payment_ref = $1 limit 1`, [ref]));
  }
  if (url.startsWith('https://api.stripe.com/v1/')) {
    const path = url.slice('https://api.stripe.com/v1/'.length);
    const key = (init.headers as Record<string, string>)['Idempotency-Key'];
    if (path === 'checkout/sessions' && init.method === 'POST') {
      if (key && stripe.byKey.has(key)) return json(200, stripe.byKey.get(key));
      if (stripe.refuse > 0) {
        stripe.refuse--;
        return json(400, { error: { message: 'Managed Payments requires a product tax code' } });
      }
      const f = form(String(init.body));
      const amount = Number(f['line_items[0][price_data][unit_amount]']);
      // Managed Payments adds UK VAT on top of a price that doesn't say it includes tax (Stripe's docs).
      const onTop = stripe.taxOnTop || (f['line_items[0][price_data][tax_behavior]'] === 'inclusive' ? 0 : Math.round(amount * 0.2));
      const id = `cs_test_${++stripe.made}`;
      const sess: Session = { id, url: `https://checkout.stripe.test/${id}`, status: 'open', payment_status: 'unpaid', currency: 'gbp',
        amount_subtotal: amount, amount_total: amount + onTop, metadata: { order_id: f['metadata[order_id]'] }, payment_intent: null };
      stripe.sessions.set(id, sess);
      if (key) stripe.byKey.set(key, sess);
      return json(200, sess);
    }
    const m = /^checkout\/sessions\/([^/]+)(\/expire)?$/.exec(path);
    if (m) {
      const sess = stripe.sessions.get(decodeURIComponent(m[1]));
      if (!sess) return json(404, { error: { message: 'No such session' } });
      if (!m[2]) return json(200, sess);
      if (sess.status !== 'open') return json(400, { error: { message: `This session is ${sess.status}` } });
      sess.status = 'expired';
      return json(200, sess);
    }
    if (path === 'refunds') {
      stripe.refundCalls++;
      const f = form(String(init.body));
      if (!stripe.refunds.has(key)) stripe.refunds.set(key, { id: `re_${stripe.refunds.size + 1}`, payment_intent: f.payment_intent });
      return json(200, stripe.refunds.get(key));
    }
  }
  throw new Error(`unexpected fetch ${url}`);
}
globalThis.fetch = fakeFetch as typeof fetch;

// ------------------------------------------------------------------------------------------------- the calls
async function call(handler: (req: unknown, res: unknown) => Promise<void>, body: string, headers: Record<string, string>) {
  const req = { method: 'POST', headers: { host: 'hardgraftuk.co.uk', ...headers }, async *[Symbol.asyncIterator]() { yield Buffer.from(body); } };
  let status = 0;
  let out = '';
  const res = { set statusCode(v: number) { status = v; }, get statusCode() { return status; }, setHeader() {}, end(b: string) { out = b; } };
  await handler(req, res);
  return { status, body: JSON.parse(out || '{}') };
}

/** Press Buy, as the Store does. */
const buy = (who: string, product = 'game-licence') => call(checkout, JSON.stringify({ product }), { authorization: `Bearer ${who}` });

let evtN = 0;
/** Stripe sends an event (retry: the same event again). */
async function send(type: string, object: unknown, id = `evt_${++evtN}`) {
  const body = JSON.stringify({ id, type, data: { object } });
  const t = Math.floor(Date.now() / 1000);
  const sig = createHmac('sha256', SECRET).update(`${t}.${body}`).digest('hex');
  const r = await call(webhook, body, { 'stripe-signature': `t=${t},v1=${sig}` });
  return { id, ...r };
}

let piN = 0;
/** The buyer pays on Stripe's page: what Stripe sends for a card payment through Checkout, then a retry. */
async function pay(sessionId: string, extra: Partial<Session> = {}) {
  const s = stripe.sessions.get(sessionId)!;
  Object.assign(s, { status: 'complete', payment_status: 'paid', payment_intent: `pi_test_${++piN}` }, extra);
  const pi = { id: s.payment_intent, object: 'payment_intent', amount: s.amount_total, status: 'succeeded', metadata: s.metadata };
  const charge = { id: `ch_test_${piN}`, object: 'charge', payment_intent: s.payment_intent, amount: s.amount_total, paid: true, refunded: false, metadata: s.metadata };
  const out = [];
  out.push(await send('payment_intent.created', { ...pi, status: 'requires_payment_method' }));
  out.push(await send('charge.succeeded', charge));
  out.push(await send('payment_intent.succeeded', pi));
  out.push(await send('charge.updated', charge));
  const done = await send('checkout.session.completed', s);
  out.push(done);
  out.push(await send('checkout.session.completed', s, done.id)); // Stripe retrying (it didn't hear our 200)
  out.push(await send('checkout.session.completed', s, done.id));
  for (const r of out) assert.equal(r.status, 200, `webhook said ${r.status} to an event`);
  return { session: s, charge };
}

const count = async (q: string, p: unknown[] = []) => (await db.sql<{ n: number }>(q, p))[0].n;
/** What Your account's Purchases card lists, read as the buyer (Row Level Security and all). */
const history = async (who: string) => purchases(await db.as<OrderRow>(user(who),
  `select id, product_id, status, amount_pence, created_at::text, paid_at::text, refunded_at::text, failure_reason from orders
   where status in ('paid', 'refunded') order by created_at desc`));
/** Every order row the buyer can read: what Your account listed before this fix. */
const allRows = async (who: string) => (await db.as<{ status: string }>(user(who), `select status from orders order by created_at`)).map((r) => r.status);

console.log('a purchase from end to end');

await ok('the owner\u2019s test: checkout fails twice, opens, is left, Buy again, pay: one order, one licence, one line', async () => {
  const leeko = await db.signUp('buyer.one@example.test', 'buyer_one');
  stripe.refuse = 2; // "We couldn't open the checkout" (no tax code, before #235)
  assert.equal((await buy(leeko)).status, 502);
  assert.equal((await buy(leeko)).status, 502);
  const first = await buy(leeko);
  assert.equal(first.status, 200);
  // Back to the Store from Stripe's page, and Buy again: the same checkout, not a new one.
  const again = await buy(leeko);
  if (!REPRO) {
    assert.equal(again.body.url, first.body.url);
    assert.equal(again.body.order, first.body.order);
  }
  const sessionId = String(again.body.url).split('/').pop()!;
  const { session } = await pay(sessionId);
  if (REPRO) {
    console.log('     REPRO Stripe sessions made:', stripe.made);
    console.log('     REPRO every order the account page listed:', await allRows(leeko));
    console.log('     REPRO what the webhook made of the payment:', (await db.sql(`select event_type, result from payment_events where result is not null order by received_at`)));
    console.log('     REPRO licences on the account:', await count(`select count(*)::int n from game_licenses where owner_id = $1`, [leeko]),
      '| can play:', await db.one(user(leeko), 'select has_game_access()'));
    return;
  }
  assert.equal(stripe.made, 1, 'Stripe sessions made');
  assert.equal(await count(`select count(*)::int n from orders o join profiles p on p.id = o.user_id where p.username = 'buyer_one' and o.status = 'paid'`), 1);
  assert.equal(await count(`select count(*)::int n from orders o join profiles p on p.id = o.user_id where p.username = 'buyer_one' and o.status = 'pending'`), 0);
  assert.equal(await count(`select count(*)::int n from game_licenses where owner_id = $1`, [leeko]), 1);
  assert.equal(await count(`select count(*)::int n from store_transactions where order_id = $1`, [session.metadata.order_id]), 1);
  assert.equal(await db.one(user(leeko), 'select has_game_access()'), true);
  const h = await history(leeko);
  assert.equal(h.length, 1);
  assert.equal(h[0].title, 'Hard Graft: the full game');
  assert.equal(h[0].price, '\u00a39.99');
  assert.equal(h[0].status, 'Paid');
  assert.match(h[0].gave, /^Your game licence/);
  // Every other order the clicks made is closed, not left pending.
  assert.deepEqual((await allRows(leeko)).sort(), ['cancelled', 'cancelled', 'cancelled', 'paid']);
  // Buy once more: already owned, nothing made.
  assert.equal((await buy(leeko)).status, 409);
  assert.equal(stripe.made, 1);
});

if (!REPRO) {
  await ok('a checkout that expired on Stripe is closed here and a fresh one opened; its expiry event changes nothing', async () => {
    const amy = await db.signUp('amy@example.test', 'amy_buys');
    const a = await buy(amy);
    const old = stripe.sessions.get(String(a.body.url).split('/').pop()!)!;
    old.status = 'expired';
    const b = await buy(amy);
    assert.notEqual(b.body.url, a.body.url);
    assert.equal((await send('checkout.session.expired', old)).status, 200);
    await pay(String(b.body.url).split('/').pop()!);
    assert.equal((await history(amy)).length, 1);
    assert.deepEqual((await allRows(amy)).sort(), ['cancelled', 'paid']);
  });

  await ok('paid twice for the game (two checkouts open at once): one licence, the second payment given back once', async () => {
    const sam = await db.signUp('sam@example.test', 'sam_twice');
    // Two orders and two live sessions, as two tabs could have made before this fix.
    const o1 = await db.one<{ id: string }>(service, `select to_jsonb(create_order($1, 'sam@example.test', 'game-licence'))`, [sam]);
    const o2 = await db.one<{ id: string }>(service, `select to_jsonb(create_order($1, 'sam@example.test', 'game-licence'))`, [sam]);
    const mk = (order: string) => {
      const id = `cs_test_${++stripe.made}`;
      const sess: Session = { id, url: `https://checkout.stripe.test/${id}`, status: 'open', payment_status: 'unpaid', currency: 'gbp', amount_subtotal: 999, amount_total: 999, metadata: { order_id: order }, payment_intent: null };
      stripe.sessions.set(id, sess);
      return id;
    };
    const s1 = mk(o1.id);
    const s2 = mk(o2.id);
    await pay(s1);
    const before = stripe.refundCalls;
    const { session, charge } = await pay(s2);
    assert.equal(stripe.refunds.size, 1, 'one refund');
    assert.ok(stripe.refundCalls - before >= 2, 'retries asked again, and Stripe\u2019s idempotency key kept it to one');
    assert.equal([...stripe.refunds.values()][0].payment_intent, session.payment_intent);
    assert.equal(await count(`select count(*)::int n from game_licenses where owner_id = $1`, [sam]), 1);
    // Stripe then says the refund went through: the order is refunded, the licence from the first order stays.
    assert.equal((await send('charge.refunded', { ...charge, refunded: true })).status, 200);
    assert.equal(await db.one(user(sam), 'select has_game_access()'), true);
    const h = await history(sam);
    assert.deepEqual(h.map((p) => p.status).sort(), ['Paid', 'Refunded']);
  });

  await ok('tax added on top, or paid in another currency, still fulfils at the price in pounds', async () => {
    const tia = await db.signUp('tia@example.test', 'tia_tax');
    stripe.taxOnTop = 200;
    const a = await buy(tia);
    stripe.taxOnTop = 0;
    await pay(String(a.body.url).split('/').pop()!);
    assert.equal(await db.one(user(tia), 'select has_game_access()'), true);
    const eve = await db.signUp('eve@example.test', 'eve_euro');
    const b = await buy(eve);
    await pay(String(b.body.url).split('/').pop()!, { currency: 'eur', amount_subtotal: 1180, amount_total: 1180,
      currency_conversion: { source_currency: 'gbp', amount_subtotal: 999, amount_total: 999 } });
    assert.equal(await db.one(user(eve), 'select has_game_access()'), true);
  });

  await ok('an event refused for an amount we read wrong is taken when Stripe sends it again', async () => {
    const rio = await db.signUp('rio@example.test', 'rio_retry');
    const a = await buy(rio);
    const s = stripe.sessions.get(String(a.body.url).split('/').pop()!)!;
    Object.assign(s, { status: 'complete', payment_status: 'paid', payment_intent: 'pi_test_retry', amount_total: 1199 });
    // What the old webhook did with tax on top: the total, refused as a mismatch.
    const r = await db.one<{ error: string }>(service, `select fulfil_order('evt_old', 'checkout.session.completed', $1, 1199, 'pi_test_retry')`, [s.metadata.order_id]);
    assert.equal(r.error, 'amount_mismatch');
    // Resent from Stripe's dashboard after the fix.
    assert.equal((await send('checkout.session.completed', s, 'evt_old')).status, 200);
    assert.equal(await db.one(user(rio), 'select has_game_access()'), true);
    assert.equal((await history(rio)).length, 1);
  });

  await ok('a refund takes the licence back, and the purchase shows once, as refunded', async () => {
    const ken = await db.signUp('ken@example.test', 'ken_refund');
    const a = await buy(ken);
    const { charge } = await pay(String(a.body.url).split('/').pop()!);
    await send('charge.refunded', { ...charge, refunded: true });
    await send('charge.refunded', { ...charge, refunded: true });
    assert.equal(await db.one(user(ken), 'select has_game_access()'), false);
    const h = await history(ken);
    assert.equal(h.length, 1);
    assert.equal(h[0].status, 'Refunded');
  });

  await ok('a partial refund keeps the purchase and is noted for an admin', async () => {
    const pat = await db.signUp('pat@example.test', 'pat_part');
    const a = await buy(pat);
    const { charge } = await pay(String(a.body.url).split('/').pop()!);
    const r = await send('charge.refunded', { ...charge, refunded: false, amount: 999, amount_refunded: 300 });
    assert.equal(r.status, 200);
    assert.equal(await db.one(user(pat), 'select has_game_access()'), true);
    const [note] = await db.sql<{ result: string; order_id: string }>(`select result, order_id from payment_events where id = $1`, [r.id]);
    assert.match(note.result, /partial refund \(300 of 999p\): check by hand/);
    assert.equal(note.order_id, a.body.order);
    assert.equal((await history(pat))[0].status, 'Paid');
  });

  await ok('a gift: the buyer gets a code only they can see, a friend uses it once, and it is wiped', async () => {
    await db.sql(`update products set active = true, price_pence = 999 where id = 'game-gift'`);
    const gus = await db.signUp('gus@example.test', 'gus_giver');
    const fay = await db.signUp('fay@example.test', 'fay_friend');
    const eve = await db.signUp('nosy@example.test', 'nosy_eve');
    type G = { order_id: string; status: string; code: string | null };
    const gifts = (id: string) => db.as<G>(user(id), 'select * from my_gifts()');
    // Owning the game doesn't stop you buying it for someone, twice.
    await pay(String((await buy(gus)).body.url).split('/').pop()!);
    const a = await buy(gus, 'game-gift');
    assert.equal(a.status, 200);
    const { charge } = await pay(String(a.body.url).split('/').pop()!);
    const b = await buy(gus, 'game-gift');
    assert.notEqual(a.body.order, b.body.order);
    const second = await pay(String(b.body.url).split('/').pop()!);
    const got = await gifts(gus);
    assert.deepEqual(got.map((g) => g.status), ['ready', 'ready']);
    const code = got.find((g) => g.order_id === a.body.order)!.code!;
    assert.match(code, /^HG(-[0-9A-Z]{4}){4}$/);
    assert.deepEqual(await gifts(eve), []);
    assert.ok(await db.fails(user(gus), 'select * from gift_codes'), 'the table itself is closed');
    // The friend's, and only once.
    assert.equal((await db.one<{ ok: boolean }>(user(fay), 'select redeem_licence($1)', [code])).ok, true);
    assert.equal(await db.one(user(fay), 'select has_game_access()'), true);
    assert.equal((await db.one<{ ok: boolean }>(user(eve), 'select redeem_licence($1)', [code])).ok, false);
    const used = (await gifts(gus)).find((g) => g.order_id === a.body.order)!;
    assert.deepEqual([used.status, used.code], ['used', null]);
    // Refunded before it's used: the code stops working.
    const left = (await gifts(gus)).find((g) => g.order_id === b.body.order)!.code!;
    await send('charge.refunded', { ...second.charge, refunded: true });
    assert.equal((await db.one<{ ok: boolean }>(user(eve), 'select redeem_licence($1)', [left])).ok, false);
    assert.deepEqual((await gifts(gus)).map((g) => [g.status, g.code]).sort(), [['cancelled', null], ['used', null]]);
    assert.equal(await db.one(user(gus), 'select has_game_access()'), true, 'their own game is untouched');
    assert.ok(charge);
    assert.equal((await history(gus)).length, 3);
  });

  await ok('a cash pack: one order, credited once, one line', async () => {
    const cal = await db.signUp('cal@example.test', 'cal_cash');
    const a = await buy(cal, 'cash-10k');
    await buy(cal, 'cash-10k');
    await pay(String(a.body.url).split('/').pop()!);
    assert.equal(Number((await db.as<{ cash: string }>(user(cal), 'select cash from wallets'))[0].cash), 10000);
    assert.equal((await history(cal)).length, 1);
  });

  await ok('before migration 12 is applied, checkout still works as it did', async () => {
    missing.add('pending_orders_for');
    missing.add('cancel_order');
    const old = await db.signUp('old@example.test', 'old_schema');
    stripe.refuse = 1;
    assert.equal((await buy(old)).status, 502);
    const a = await buy(old);
    assert.equal(a.status, 200);
    await pay(String(a.body.url).split('/').pop()!);
    assert.equal(await db.one(user(old), 'select has_game_access()'), true);
    // The page still shows one purchase: it lists only paid orders whether or not the migration is in.
    assert.equal((await history(old)).length, 1);
    missing.clear();
  });
}

console.log(`\n${passed} purchase flow checks passed`);
