/**
 * The platform database (supabase/migrations, docs/PLATFORM.md): accounts, admin bootstrap, licences, the wallet,
 * promo codes, orders and payments, the forum and the admin tools, each tried as the API caller who'd use it and
 * as one who shouldn't. Runs on an embedded Postgres (tests/platform/db.ts); no Supabase project needed.
 */
import assert from 'node:assert/strict';
import { anon, service, TestDb, user } from './platform/db';

let passed = 0;
async function ok(name: string, fn: () => Promise<void>): Promise<void> {
  await fn();
  passed++;
  console.log(`  ok   ${name}`);
}
const denied = (msg: string | null) => assert.ok(msg && /permission denied|not allowed|row-level security|42501/i.test(msg), `expected a refusal, got ${msg}`);

const db = await TestDb.create();
const ownerEmail = 'decca@example.test';
await db.sql(`insert into public.admin_allowlist (email, username) values ($1, 'Decca')`, [ownerEmail]);
// Decca signs up but hasn't verified yet; leeko comes later.
const decca = await db.signUp(ownerEmail, 'Decca', false);
const alice = await db.signUp('alice@example.test', 'alice');
const bob = await db.signUp('bob@example.test', 'Bob_99');
const admin = user(decca);

console.log('accounts');

await ok('sign-up makes a profile and an empty wallet', async () => {
  const p = await db.as<{ username: string; status: string }>(user(alice), 'select username, status from profiles where id = $1', [alice]);
  assert.deepEqual(p[0], { username: 'alice', status: 'active' });
  const w = await db.as<{ cash: string; lives: number }>(user(alice), 'select cash, lives from wallets');
  assert.equal(Number(w[0].cash), 0);
  assert.equal(w[0].lives, 0);
});

await ok('usernames are unique ignoring case, shaped, and reserved names are refused', async () => {
  await assert.rejects(db.signUp('a2@example.test', 'ALICE'), /username_taken/);
  await assert.rejects(db.signUp('a3@example.test', 'ab'), /username_invalid/);
  await assert.rejects(db.signUp('a4@example.test', 'no spaces'), /username_invalid/);
  await assert.rejects(db.signUp('a5@example.test', 'Admin'), /username_reserved/);
  await assert.rejects(db.signUp('a6@example.test', 'leeko'), /username_reserved/);
  assert.equal(await db.one(anon, `select check_username('alice')`), 'username_taken');
  assert.equal(await db.one(anon, `select check_username('newname')`), 'ok');
});

await ok('nobody can read another account, and visitors can read no profile at all', async () => {
  assert.equal((await db.as(user(alice), 'select * from profiles where id = $1', [bob])).length, 0);
  assert.equal((await db.as(user(alice), 'select * from wallets where user_id = $1', [bob])).length, 0);
  denied(await db.fails(anon, 'select * from profiles'));
  const card = await db.as(anon, 'select * from profile_cards where id = $1', [bob]);
  assert.deepEqual(Object.keys(card[0]).sort(), ['avatar_url', 'created_at', 'id', 'role', 'username']);
});

await ok('a user can change their avatar and nothing else on their profile', async () => {
  await db.as(user(alice), `update profiles set avatar_url = 'https://example.test/a.png' where id = $1`, [alice]);
  denied(await db.fails(user(alice), `update profiles set status = 'active' where id = $1`, [alice]));
  denied(await db.fails(user(alice), `update profiles set username = 'alice2' where id = $1`, [alice]));
});

console.log('administrators');

await ok('the allow-listed email is no admin until it is verified, then it is', async () => {
  assert.equal(await db.one(admin, 'select is_admin()'), false);
  denied(await db.fails(admin, 'select admin_overview()'));
  await db.verify(decca);
  assert.equal(await db.one(admin, 'select is_admin()'), true);
  const log = await db.sql<{ action: string }>(`select action from audit_logs where target_user_id = $1`, [decca]);
  assert.ok(log.some((r) => r.action === 'role.bootstrap'));
});

await ok('a lookalike name on another email gets nothing, and the reserved name stays reserved', async () => {
  await assert.rejects(db.signUp('fake@example.test', 'decca'), /username_reserved|username_taken/);
  const mallory = await db.signUp('mallory@example.test', 'Decca_Official');
  assert.equal(await db.one(user(mallory), 'select is_admin()'), false);
});

await ok('a member cannot give themselves a role, read the allow-list or call admin functions', async () => {
  denied(await db.fails(user(alice), `insert into user_roles (user_id, role) values ($1, 'admin')`, [alice]));
  denied(await db.fails(user(alice), `select * from admin_allowlist`));
  denied(await db.fails(user(alice), `insert into admin_allowlist (email) values ('alice@example.test')`));
  denied(await db.fails(user(alice), `select admin_set_role($1, 'admin', true, 'please')`, [alice]));
  denied(await db.fails(user(alice), `select * from admin_generate_licences(1, 'test')`));
  denied(await db.fails(user(alice), `select admin_adjust_wallet($1, 'cash', 1000, 'free money')`, [alice]));
  denied(await db.fails(anon, `select admin_overview()`));
  assert.equal(await db.one(user(alice), 'select is_admin()'), false);
});

console.log('licences');

const codes = (await db.as<{ code: string; license_id: string }>(admin, `select * from admin_generate_licences(6, 'test', 'test batch')`));

await ok('generated codes look right, are all different, and only their hash is kept', async () => {
  assert.equal(codes.length, 6);
  for (const c of codes) assert.match(c.code, /^HG-[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}$/);
  assert.equal(new Set(codes.map((c) => c.code)).size, 6);
  const dump = JSON.stringify(await db.sql(`select * from game_licenses`));
  for (const c of codes) assert.ok(!dump.includes(c.code.slice(3).replace(/-/g, '')) && !dump.includes(c.code), 'code stored in plain text');
  assert.equal((await db.sql(`select count(*)::int n from game_licenses where status = 'available'`))[0].n, 6);
});

await ok('admins can only make complimentary or test licences, 1 to 1,000 at a time', async () => {
  assert.ok(await db.fails(admin, `select * from admin_generate_licences(1, 'purchase')`));
  assert.ok(await db.fails(admin, `select * from admin_generate_licences(0, 'test')`));
  assert.ok(await db.fails(admin, `select * from admin_generate_licences(1001, 'test')`));
});

await ok('a member redeems a valid code: they own the game, with the date recorded', async () => {
  const r = await db.one<{ ok: boolean }>(user(alice), `select redeem_licence($1)`, [codes[0].code.toLowerCase().replace(/-/g, ' ')]);
  assert.equal(r.ok, true);
  const e = await db.one<{ owns_game: boolean; game_access: boolean; activated_at: string; licence_hint: string }>(user(alice), 'select my_entitlement()');
  assert.equal(e.owns_game, true);
  assert.equal(e.game_access, true);
  assert.ok(e.activated_at);
  assert.equal(e.licence_hint, codes[0].code.slice(-4));
});

await ok('a redeemed code cannot be used by anyone else, and says nothing about who has it', async () => {
  const r = await db.one<{ ok: boolean; error: string }>(user(bob), `select redeem_licence($1)`, [codes[0].code]);
  assert.deepEqual(r, { ok: false, error: 'already_redeemed' });
  assert.ok(!JSON.stringify(r).includes(alice));
});

await ok('one licence per account: a second code is refused, and the database refuses it too', async () => {
  const r = await db.one<{ error: string }>(user(alice), `select redeem_licence($1)`, [codes[1].code]);
  assert.equal(r.error, 'already_owned');
  await assert.rejects(db.sql(`update game_licenses set status = 'redeemed', owner_id = $1, activated_at = now() where id = $2`, [alice, codes[1].license_id]), /one_licence_per_account/);
});

await ok('invalid codes are refused', async () => {
  for (const bad of ['', 'HG-0000-0000-0000-0000', 'not a code', codes[1].code.slice(0, -1)]) {
    assert.equal((await db.one<{ error: string }>(user(bob), `select redeem_licence($1)`, [bad])).error, 'invalid');
  }
});

await ok('a redeemed licence never goes back, never changes owner and is never deleted, even by the server', async () => {
  const id = (await db.sql<{ id: string }>(`select id from game_licenses where owner_id = $1`, [alice]))[0].id;
  assert.ok(await db.fails(service, `update game_licenses set status = 'available', owner_id = null where id = $1`, [id]));
  assert.ok(await db.fails(service, `update game_licenses set owner_id = $1 where id = $2`, [bob, id]));
  assert.ok(await db.fails(service, `delete from game_licenses where id = $1`, [id]));
  assert.ok(await db.fails(service, `delete from license_redemptions`));
  denied(await db.fails(user(alice), `select * from game_licenses`));
});

await ok('the API can never read codes, hashes or other people\'s licences', async () => {
  denied(await db.fails(user(bob), `select code_hash from game_licenses`));
  denied(await db.fails(anon, `select * from game_licenses`));
  const mine = await db.as(user(bob), `select * from license_redemptions`);
  assert.equal(mine.length, 0);
});

await ok('a revoked licence is refused and its history kept', async () => {
  await db.as(admin, `select admin_revoke_licence($1, 'test of revoking')`, [codes[2].license_id]);
  assert.equal((await db.one<{ error: string }>(user(bob), `select redeem_licence($1)`, [codes[2].code])).error, 'revoked');
  const h = await db.as<{ action: string }>(admin, `select action from admin_licence_history($1)`, [codes[2].license_id]);
  assert.deepEqual(h.map((r) => r.action), ['created', 'revoked']);
});

await ok('an unverified or suspended account cannot redeem', async () => {
  const carol = await db.signUp('carol@example.test', 'carol', false);
  assert.equal((await db.one<{ error: string }>(user(carol), `select redeem_licence($1)`, [codes[3].code])).error, 'email_not_verified');
  await db.verify(carol);
  await db.as(admin, `select admin_set_account_status($1, 'suspended', 'testing suspension')`, [carol]);
  assert.equal((await db.one<{ error: string }>(user(carol), `select redeem_licence($1)`, [codes[3].code])).error, 'account_restricted');
  await db.as(admin, `select admin_set_account_status($1, 'active', 'back again')`, [carol]);
});

await ok('ten wrong codes an hour and the account has to wait', async () => {
  const dan = await db.signUp('dan@example.test', 'dan');
  for (let i = 0; i < 10; i++) await db.as(user(dan), `select redeem_licence('HG-0000-0000-0000-000${i % 10}')`);
  assert.equal((await db.one<{ error: string }>(user(dan), `select redeem_licence($1)`, [codes[3].code])).error, 'rate_limited');
});

await ok('two people racing for one code: the second finds it gone (the claim is one locked row)', async () => {
  // PGlite is a single connection, so the two can't truly overlap here; Postgres's row lock in redeem_licence
  // (select ... for update, then the status check) is what decides a real race. This checks the loser's view.
  const erin = await db.signUp('erin@example.test', 'erin');
  const finn = await db.signUp('finn@example.test', 'finn');
  const [a, b] = await Promise.all([
    db.one<{ ok: boolean }>(user(erin), `select redeem_licence($1)`, [codes[4].code]),
    db.one<{ ok: boolean }>(user(finn), `select redeem_licence($1)`, [codes[4].code]),
  ]);
  assert.equal([a.ok, b.ok].filter(Boolean).length, 1);
  assert.equal((await db.sql(`select count(*)::int n from license_redemptions where license_id = $1 and action = 'redeemed'`, [codes[4].license_id]))[0].n, 1);
});

await ok('a code at sign-up is held until the email is verified, then becomes theirs', async () => {
  const gina = await db.signUp('gina@example.test', 'gina', false);
  denied(await db.fails(user(gina), `select reserve_licence_for_signup($1, $2)`, [gina, codes[5].code]));
  const r = await db.one<{ ok: boolean; redeemed: boolean }>(service, `select reserve_licence_for_signup($1, $2)`, [gina, codes[5].code]);
  assert.deepEqual([r.ok, r.redeemed], [true, false]);
  assert.equal((await db.one<{ error: string }>(user(bob), `select redeem_licence($1)`, [codes[5].code])).error, 'already_redeemed');
  assert.equal(await db.one(user(gina), 'select has_game_access()'), false);
  await db.verify(gina);
  assert.equal(await db.one(user(gina), 'select has_game_access()'), true);
});

await ok('a sign-up that never verifies loses the hold, and the licence was never used up', async () => {
  const [spare] = await db.as<{ code: string; license_id: string }>(admin, `select * from admin_generate_licences(1, 'test')`);
  const ghost = await db.signUp('ghost@example.test', 'ghost', false);
  await db.as(service, `select reserve_licence_for_signup($1, $2)`, [ghost, spare.code]);
  await db.sql(`update game_licenses set reserved_until = now() - interval '1 minute' where id = $1`, [spare.license_id]);
  assert.equal(await db.one(service, 'select release_lapsed_reservations()'), 1);
  assert.equal((await db.one<{ ok: boolean }>(user(bob), `select redeem_licence($1)`, [spare.code])).ok, true);
  await db.verify(ghost);
  assert.equal(await db.one(user(ghost), 'select has_game_access()'), false);
});

await ok('the sign-up page can hold a code for a new, unverified account with the public key only', async () => {
  const [a, b] = await db.as<{ code: string; license_id: string }>(admin, `select * from admin_generate_licences(2, 'test')`);
  const nia = await db.signUp('nia@example.test', 'nia', false);
  const r = await db.one<{ ok: boolean; redeemed: boolean }>(anon, `select claim_licence_at_signup($1, $2)`, [nia, a.code]);
  assert.deepEqual([r.ok, r.redeemed], [true, false]);
  assert.equal(await db.one(user(nia), 'select has_game_access()'), false);
  await db.verify(nia);
  assert.equal(await db.one(user(nia), 'select has_game_access()'), true);
  // Verified, or made more than 30 minutes ago: too late for this route (a signed-in user uses redeem_licence).
  assert.equal((await db.one<{ error: string }>(anon, `select claim_licence_at_signup($1, $2)`, [bob, b.code])).error, 'too_late');
  const old = await db.signUp('old@example.test', 'oldtimer', false);
  await db.sql(`update profiles set created_at = now() - interval '31 minutes' where id = $1`, [old]);
  assert.equal((await db.one<{ error: string }>(anon, `select claim_licence_at_signup($1, $2)`, [old, b.code])).error, 'too_late');
  assert.equal((await db.as(anon, `select 1 from license_redemptions`).catch(() => [])).length, 0);
});

await ok('an admin can give an existing player the game, once, with a reason, and it is logged', async () => {
  const hal = await db.signUp('hal@example.test', 'hal');
  assert.ok(await db.fails(admin, `select admin_issue_licence($1, 'complimentary', '')`, [hal]));
  const r = await db.one<{ ok: boolean; hint: string }>(admin, `select admin_issue_licence($1, 'migration', 'played the preview')`, [hal]);
  assert.equal(r.ok, true);
  assert.equal(await db.one(user(hal), 'select has_game_access()'), true);
  assert.equal((await db.one<{ error: string }>(admin, `select admin_issue_licence($1, 'complimentary', 'again')`, [hal])).error, 'already_owned');
  assert.ok((await db.sql(`select 1 from audit_logs where action = 'licence.issue' and target_user_id = $1`, [hal])).length === 1);
});

await ok('admins find licences by their last four, but never see a code again', async () => {
  const found = await db.as<Record<string, unknown>>(admin, `select * from admin_find_licences($1)`, [codes[0].code.slice(-4)]);
  assert.ok(found.some((l) => l.owner_username === 'alice'));
  assert.ok(!JSON.stringify(found).includes(codes[0].code));
});

console.log('wallet');

await ok('admins add and remove cash and lives with a reason; the ledger adds up', async () => {
  await db.as(admin, `select admin_adjust_wallet($1, 'cash', 500, 'welcome bonus')`, [bob]);
  await db.as(admin, `select admin_adjust_wallet($1, 'cash', -200, 'correction')`, [bob]);
  await db.as(admin, `select admin_adjust_wallet($1, 'lives', 3, 'compensation')`, [bob]);
  const w = (await db.as<{ cash: string; lives: number }>(user(bob), 'select cash, lives from wallets'))[0];
  assert.deepEqual([Number(w.cash), w.lives], [300, 3]);
  const tx = await db.as<{ amount: string; balance_before: string; balance_after: string; actor_id: string }>(user(bob),
    `select amount, balance_before, balance_after, actor_id from wallet_transactions where currency = 'cash' order by created_at`);
  assert.deepEqual(tx.map((t) => [Number(t.balance_before), Number(t.amount), Number(t.balance_after)]), [[0, 500, 500], [500, -200, 300]]);
  assert.equal(tx[0].actor_id, decca);
  assert.equal((await db.sql(`select count(*)::int n from audit_logs where action = 'wallet.adjust' and target_user_id = $1`, [bob]))[0].n, 3);
});

await ok('no reason, or taking more than is there, is refused', async () => {
  assert.match((await db.fails(admin, `select admin_adjust_wallet($1, 'cash', 10, '')`, [bob]))!, /reason/);
  assert.match((await db.fails(admin, `select admin_adjust_wallet($1, 'lives', -4, 'too many')`, [bob]))!, /insufficient/);
});

await ok('a user can neither write their balance nor call the ledger function', async () => {
  denied(await db.fails(user(bob), `update wallets set cash = 999999`));
  denied(await db.fails(user(bob), `insert into wallet_transactions (user_id, currency, amount, balance_before, balance_after, kind, reason, source, idempotency_key) values ($1, 'cash', 5, 0, 5, 'promo', 'x', 'x', 'x')`, [bob]));
  denied(await db.fails(user(bob), `select wallet_apply($1, 'cash', 1000, 'game_reward', 'x', 'x', 'k1', null)`, [bob]));
  denied(await db.fails(anon, `select * from wallets`));
});

await ok('the same idempotency key moves a balance once', async () => {
  const a = await db.sql<{ id: string }>(`select (wallet_apply($1, 'cash', 50, 'game_reward', 'boss', 'game', 'run-1', null)).id`, [bob]);
  const b = await db.sql<{ id: string }>(`select (wallet_apply($1, 'cash', 50, 'game_reward', 'boss', 'game', 'run-1', null)).id`, [bob]);
  assert.equal(a[0].id, b[0].id);
  assert.equal(Number((await db.sql<{ cash: string }>(`select cash from wallets where user_id = $1`, [bob]))[0].cash), 350);
});

await ok('the game spends only, only for an owner, once per key and never below zero (game_spend)', async () => {
  const gus = await db.signUp('gus@example.test', 'gus');
  const spend = (amount: number, key: string) => db.fails(service, `select game_spend($1, 'cash', $2, 'bail', $3)`, [gus, amount, key]);
  await db.as(admin, `select admin_adjust_wallet($1, 'cash', 100, 'starter cash')`, [gus]);
  assert.match((await spend(-10, 'game:save1-0001'))!, /no_game_access/);
  await db.as(admin, `select admin_issue_licence($1, 'complimentary', 'game spend test')`, [gus]);
  assert.equal(await spend(-30, 'game:save1-0001'), null);
  assert.equal(await spend(-30, 'game:save1-0001'), null); // the same key again changes nothing
  assert.match((await spend(10, 'game:save1-0002'))!, /spend_only/);
  assert.match((await spend(-10, 'save1-0003'))!, /bad_key/);
  assert.match((await spend(-500, 'game:save1-0004'))!, /insufficient/);
  const w = (await db.as<{ cash: string }>(user(gus), 'select cash from wallets'))[0];
  assert.equal(Number(w.cash), 70);
  denied(await db.fails(user(gus), `select game_spend($1, 'cash', -1, 'self', 'game:self-0001')`, [gus]));
});

console.log('promo codes');

const promo = await db.one<{ id: string }>(admin, 'select to_jsonb(p) from ' +
  `admin_save_promo(null, 'decca100', 'test code', 100, 0, 0, null, null, null, 2, 1, null) p`);

await ok('a new code starts switched off', async () => {
  assert.equal((await db.one<{ error: string }>(user(alice), `select redeem_promo('DECCA100')`)).error, 'invalid');
});

await ok('switched on, it pays once per person and stops at its total', async () => {
  await db.as(admin, `select admin_set_promo_active($1, true)`, [promo.id]);
  const r = await db.one<{ ok: boolean; cash: number }>(user(alice), `select redeem_promo(' decca100 ')`);
  assert.deepEqual([r.ok, Number(r.cash)], [true, 100]);
  assert.equal((await db.one<{ error: string }>(user(alice), `select redeem_promo('DECCA100')`)).error, 'already_used');
  assert.equal((await db.one<{ ok: boolean }>(user(bob), `select redeem_promo('DECCA100')`)).ok, true);
  const carolId = (await db.sql<{ id: string }>(`select id from profiles where username = 'carol'`))[0].id;
  assert.equal((await db.one<{ error: string }>(user(carolId), `select redeem_promo('DECCA100')`)).error, 'used_up');
  assert.equal(Number((await db.as<{ cash: string }>(user(alice), 'select cash from wallets'))[0].cash), 100);
});

await ok('expired and switched-off codes are refused at once', async () => {
  const lives = await db.one<{ id: string }>(admin,
    `select to_jsonb(p) from admin_save_promo(null, 'LEEKO5', 'lives', 0, 5, 0, null, null, now() - interval '1 day', null, 1, true) p`);
  assert.equal((await db.one<{ error: string }>(user(alice), `select redeem_promo('LEEKO5')`)).error, 'expired');
  await db.as(admin, `select admin_save_promo($1, 'LEEKO5', 'lives', 0, 5, 0, null, null, null, null, 1, true)`, [lives.id]);
  await db.as(admin, `select admin_set_promo_active($1, false, 'paused')`, [lives.id]);
  assert.equal((await db.one<{ error: string }>(user(alice), `select redeem_promo('LEEKO5')`)).error, 'invalid');
});

await ok('a promo code never gives the game, and members cannot see or make codes', async () => {
  const ivy = await db.signUp('ivy@example.test', 'ivy');
  const unlock = await db.one<{ id: string }>(admin,
    `select to_jsonb(p) from admin_save_promo(null, 'UNLOCKALL', 'unlock', 0, 0, 0, 'skin.gold', null, null, null, 1, true) p`);
  assert.ok(unlock.id);
  await db.as(user(ivy), `select redeem_promo('UNLOCKALL')`);
  assert.equal(await db.one(user(ivy), 'select has_game_access()'), false);
  assert.equal((await db.as(user(ivy), 'select * from promotional_codes')).length, 0);
  denied(await db.fails(user(ivy), `insert into promotional_codes (code, reward_cash) values ('FREE', 1000)`));
});

console.log('orders and payments');

await ok('visitors can read the store, which shows only switched-on products', async () => {
  assert.deepEqual(await db.as(anon, `select id from products`), []);
  await db.sql(`update products set active = true where id = 'lives-5'`);
  assert.deepEqual((await db.as<{ id: string }>(anon, `select id from products`)).map((p) => p.id), ['lives-5']);
  await db.sql(`update products set active = false where id = 'lives-5'`);
});

await ok('with payments off no order can even be made', async () => {
  await db.sql(`update products set active = true, price_pence = 1499 where id = 'game-licence'`);
  assert.match((await db.fails(service, `select create_order(null, 'buyer@example.test', 'game-licence')`))!, /payments_disabled/);
  denied(await db.fails(user(bob), `select create_order($1, null, 'cash-10k')`, [bob]));
});

await db.sql(`update app_settings set value = 'true' where key = 'payments_enabled'`);
await db.sql(`update products set active = true where id = 'cash-10k'`);

await ok('only the server can mark an order paid, and only for the right amount', async () => {
  const o = await db.one<{ id: string; amount_pence: number }>(service, `select to_jsonb(create_order($1, null, 'game-licence'))`, [
    (await db.sql<{ id: string }>(`select id from profiles where username = 'ivy'`))[0].id]);
  denied(await db.fails(user(bob), `select fulfil_order('evt_x', 'checkout.session.completed', $1, 1499, 'pi_x')`, [o.id]));
  denied(await db.fails(user(bob), `update orders set status = 'paid', paid_at = now() where id = $1`, [o.id]));
  assert.equal((await db.one<{ error: string }>(service, `select fulfil_order('evt_1', 'checkout.session.completed', $1, 1, 'pi_1')`, [o.id])).error, 'amount_mismatch');
  const done = await db.one<{ ok: boolean; licence: string }>(service, `select fulfil_order('evt_2', 'checkout.session.completed', $1, 1499, 'pi_1')`, [o.id]);
  assert.deepEqual([done.ok, done.licence], [true, 'redeemed']);
  const ivyId = (await db.sql<{ id: string }>(`select id from profiles where username = 'ivy'`))[0].id;
  assert.equal(await db.one(user(ivyId), 'select has_game_access()'), true);
  const again = await db.one<{ duplicate: boolean }>(service, `select fulfil_order('evt_2', 'checkout.session.completed', $1, 1499, 'pi_1')`, [o.id]);
  assert.equal(again.duplicate, true);
  const other = await db.one<{ duplicate: boolean }>(service, `select fulfil_order('evt_3', 'checkout.session.completed', $1, 1499, 'pi_1')`, [o.id]);
  assert.equal(other.duplicate, true);
  assert.equal((await db.sql(`select count(*)::int n from game_licenses where order_id = $1`, [o.id]))[0].n, 1);
});

await ok('a guest purchase issues a code to email, which redeems like any other', async () => {
  const o = await db.one<{ id: string }>(service, `select to_jsonb(create_order(null, 'Guest@Example.test', 'game-licence'))`);
  const r = await db.one<{ licence: string; code: string; email: string }>(service, `select fulfil_order('evt_4', 'checkout.session.completed', $1, 1499, 'pi_4')`, [o.id]);
  assert.equal(r.licence, 'issued');
  assert.equal(r.email, 'guest@example.test');
  const jo = await db.signUp('guest@example.test', 'joanne');
  assert.equal((await db.one<{ ok: boolean }>(user(jo), `select redeem_licence($1)`, [r.code])).ok, true);
});

await ok('cash packs need an account, credit once, and a refund takes back what is left', async () => {
  assert.match((await db.fails(service, `select create_order(null, 'x@example.test', 'cash-10k')`))!, /account_required/);
  const o = await db.one<{ id: string }>(service, `select to_jsonb(create_order($1, null, 'cash-10k'))`, [alice]);
  await db.as(service, `select fulfil_order('evt_5', 'checkout.session.completed', $1, 99, 'pi_5')`, [o.id]);
  await db.as(service, `select fulfil_order('evt_5', 'checkout.session.completed', $1, 99, 'pi_5')`, [o.id]);
  assert.equal(Number((await db.as<{ cash: string }>(user(alice), 'select cash from wallets'))[0].cash), 10100);
  await db.as(service, `select refund_order('evt_6', 'charge.refunded', $1)`, [o.id]);
  assert.equal(Number((await db.as<{ cash: string }>(user(alice), 'select cash from wallets'))[0].cash), 100);
  const mine = await db.as<{ status: string }>(user(alice), `select status from orders`);
  assert.deepEqual(mine.map((r) => r.status), ['refunded']);
});

await ok('a refunded licence is revoked, its history kept, and access ends', async () => {
  const kim = await db.signUp('kim@example.test', 'kim');
  const o = await db.one<{ id: string }>(service, `select to_jsonb(create_order($1, null, 'game-licence'))`, [kim]);
  await db.as(service, `select fulfil_order('evt_7', 'checkout.session.completed', $1, 1499, 'pi_7')`, [o.id]);
  assert.equal(await db.one(user(kim), 'select has_game_access()'), true);
  await db.as(service, `select refund_order('evt_8', 'charge.refunded', $1)`, [o.id]);
  assert.equal(await db.one(user(kim), 'select has_game_access()'), false);
  assert.ok(await db.fails(service, `update orders set status = 'paid' where id = $1`, [o.id]));
});

await ok('one Stripe payment settles one order; a cancelled order Stripe says was paid is still settled', async () => {
  const lou = await db.signUp('lou@example.test', 'lou');
  const a = await db.one<{ id: string }>(service, `select to_jsonb(create_order($1, null, 'cash-10k'))`, [lou]);
  const b = await db.one<{ id: string }>(service, `select to_jsonb(create_order($1, null, 'cash-10k'))`, [lou]);
  assert.equal((await db.one<{ id: string }[]>(service, `select coalesce(jsonb_agg(to_jsonb(t)), '[]') from pending_orders_for($1, 'cash-10k') t`, [lou])).length, 2);
  assert.equal(await db.one(service, `select cancel_order($1, 'superseded')`, [a.id]), true);
  assert.equal(await db.one(service, `select cancel_order($1, 'superseded')`, [a.id]), false);
  // The buyer paid the old tab anyway: Stripe's word wins.
  assert.equal((await db.one<{ ok: boolean }>(service, `select fulfil_order('evt_m1', 'checkout.session.completed', $1, 99, 'pi_m1')`, [a.id])).ok, true);
  // The same payment can't settle a second order.
  assert.equal((await db.one<{ error: string }>(service, `select fulfil_order('evt_m2', 'checkout.session.completed', $1, 99, 'pi_m1')`, [b.id])).error, 'payment_already_used');
  await assert.rejects(db.sql(`insert into orders (user_id, product_id, amount_pence, status, paid_at, provider_payment_ref) values ($1, 'cash-10k', 99, 'paid', now(), 'pi_m1')`, [lou]), /orders_payment_ref_once|duplicate key/);
  denied(await db.fails(user(lou), `select cancel_order($1, 'x')`, [b.id]));
  denied(await db.fails(user(lou), `select * from pending_orders_for($1, 'cash-10k')`, [lou]));
  assert.deepEqual((await db.as<{ status: string }>(user(lou), `select status from orders order by status`)).map((r) => r.status), ['paid', 'pending']);
});

await ok('a second game licence for an owner is never made: the order is marked refund due', async () => {
  const mo = await db.signUp('mo@example.test', 'mo_twice');
  const a = await db.one<{ id: string }>(service, `select to_jsonb(create_order($1, null, 'game-licence'))`, [mo]);
  const b = await db.one<{ id: string }>(service, `select to_jsonb(create_order($1, null, 'game-licence'))`, [mo]);
  await db.as(service, `select fulfil_order('evt_t1', 'checkout.session.completed', $1, 1499, 'pi_t1')`, [a.id]);
  const r = await db.one<{ refund_due: boolean; payment_ref: string }>(service, `select fulfil_order('evt_t2', 'checkout.session.completed', $1, 1499, 'pi_t2')`, [b.id]);
  assert.deepEqual([r.refund_due, r.payment_ref], [true, 'pi_t2']);
  // A retry still asks for the refund, so a refund that failed is tried again.
  assert.equal((await db.one<{ refund_due: boolean }>(service, `select fulfil_order('evt_t2', 'checkout.session.completed', $1, 1499, 'pi_t2')`, [b.id])).refund_due, true);
  assert.equal((await db.sql(`select count(*)::int n from game_licenses where owner_id = $1`, [mo]))[0].n, 1);
  await db.as(service, `select refund_order('evt_t3', 'charge.refunded', $1)`, [b.id]);
  assert.equal(await db.one(user(mo), 'select has_game_access()'), true);
});

await db.sql(`update app_settings set value = 'false' where key = 'payments_enabled'`);

console.log('forum');

const ownerThread = await db.one<string>(user(alice), `select forum_create_thread('owners', 'Owners only', 'Hello owners')`);
const publicThread = await db.one<string>(user(bob), `select forum_create_thread('general', 'Hello all', 'First post')`);

await ok('visitors read public boards, not the Owners\' Lounge', async () => {
  assert.equal((await db.as(anon, `select * from forum_threads where id = $1`, [publicThread])).length, 1);
  assert.equal((await db.as(anon, `select * from forum_threads where id = $1`, [ownerThread])).length, 0);
  assert.equal((await db.as(anon, `select * from forum_post_view where thread_id = $1`, [ownerThread])).length, 0);
  denied(await db.fails(anon, `select forum_reply($1, 'hi')`, [publicThread]));
});

await ok('free accounts post on public boards but not in the Owners\' Lounge or staff boards', async () => {
  const lee = await db.signUp('lee@example.test', 'lee');
  assert.ok(await db.one(user(lee), `select forum_reply($1, 'Welcome')`, [publicThread]));
  assert.match((await db.fails(user(lee), `select forum_reply($1, 'let me in')`, [ownerThread]))!, /no_such_thread/);
  assert.match((await db.fails(user(lee), `select forum_create_thread('announcements', 'Big news', 'Not really')`))!, /staff_only/);
  assert.ok(await db.one(admin, `select forum_create_thread('announcements', 'Big news', 'Really')`));
});

await ok('people edit only their own posts; suspended accounts read but cannot post', async () => {
  const post = (await db.sql<{ id: string }>(`select id from forum_posts where thread_id = $1 order by created_at limit 1`, [publicThread]))[0].id;
  assert.match((await db.fails(user(alice), `select forum_edit_post($1, 'hacked')`, [post]))!, /not_your_post/);
  await db.as(user(bob), `select forum_edit_post($1, 'First post, edited')`, [post]);
  denied(await db.fails(user(bob), `update forum_posts set body = 'direct' where id = $1`, [post]));
  await db.as(admin, `select admin_set_account_status($1, 'suspended', 'spamming')`, [bob]);
  assert.match((await db.fails(user(bob), `select forum_reply($1, 'still here')`, [publicThread]))!, /account_restricted/);
  assert.equal((await db.as(user(bob), `select * from forum_threads where id = $1`, [publicThread])).length, 1);
  await db.as(admin, `select admin_set_account_status($1, 'active', 'appeal upheld')`, [bob]);
});

await ok('locked threads and removed posts', async () => {
  await db.as(admin, `select mod_thread($1, null, true, null, 'cooling off')`, [publicThread]);
  assert.match((await db.fails(user(alice), `select forum_reply($1, 'locked?')`, [publicThread]))!, /thread_locked/);
  const post = (await db.sql<{ id: string }>(`select id from forum_posts where thread_id = $1 order by created_at limit 1`, [publicThread]))[0].id;
  denied(await db.fails(user(alice), `select mod_remove_post($1, true, 'not a mod')`, [post]));
  await db.as(admin, `select mod_remove_post($1, true, 'rule 2')`, [post]);
  assert.equal((await db.as<{ body: string | null }>(anon, `select body from forum_post_view where id = $1`, [post]))[0].body, null);
  assert.ok((await db.as<{ body: string | null }>(admin, `select body from forum_post_view where id = $1`, [post]))[0].body);
  denied(await db.fails(anon, `select body from forum_posts`));
});

console.log('admin tools');

await ok('the overview counts what is there', async () => {
  const o = await db.one<Record<string, number>>(admin, 'select admin_overview()');
  assert.equal(o.users, (await db.sql<{ n: number }>(`select count(*)::int n from profiles`))[0].n);
  assert.ok(o.licensed >= 5 && o.licences_available >= 1 && o.licences_revoked >= 1);
  assert.equal(o.payments_enabled as unknown as boolean, false);
});

await ok('search by username, email or id', async () => {
  for (const q of ['bob_', 'bob@example', bob]) {
    const r = await db.as<{ id: string }>(admin, `select id from admin_search_users($1)`, [q]);
    assert.ok(r.some((u) => u.id === bob), q);
  }
});

await ok('admins cannot suspend themselves or drop their own admin role', async () => {
  assert.ok(await db.fails(admin, `select admin_set_account_status($1, 'suspended', 'oops')`, [decca]));
  assert.ok(await db.fails(admin, `select admin_set_role($1, 'admin', false, 'oops')`, [decca]));
});

await ok('a suspended account loses game access until it is reactivated', async () => {
  await db.as(admin, `select admin_set_account_status($1, 'suspended', 'chargeback')`, [alice]);
  assert.equal(await db.one(user(alice), 'select has_game_access()'), false);
  assert.equal((await db.one<{ error: string }>(user(alice), `select redeem_promo('DECCA100')`)).error, 'account_restricted');
  await db.as(admin, `select admin_set_account_status($1, 'active', 'resolved')`, [alice]);
  assert.equal(await db.one(user(alice), 'select has_game_access()'), true);
});

await ok('every admin action is in the audit log, which nobody can change', async () => {
  const actions = new Set((await db.as<{ action: string }>(admin, `select action from admin_audit(500)`)).map((r) => r.action));
  for (const a of ['role.bootstrap', 'licence.generate', 'licence.issue', 'licence.revoke', 'wallet.adjust',
                   'promo.create', 'promo.activate', 'promo.deactivate', 'account.status', 'forum.thread', 'forum.remove']) {
    assert.ok(actions.has(a), a);
  }
  const row = (await db.sql<{ actor_username: string }>(`select actor_username from audit_logs where action = 'wallet.adjust' limit 1`))[0];
  assert.equal(row.actor_username, 'Decca');
  assert.ok(await db.fails(admin, `update audit_logs set reason = 'x'`));
  assert.ok(await db.fails(service, `delete from audit_logs`));
});

await ok('a second admin (leeko) is made the same way, and admins can appoint moderators', async () => {
  await db.sql(`insert into admin_allowlist (email, username) values ('leeko@example.test', 'leeko')`);
  const leeko = await db.signUp('leeko@example.test', 'leeko');
  assert.equal(await db.one(user(leeko), 'select is_admin()'), true);
  await db.as(user(leeko), `select admin_set_role($1, 'moderator', true, 'helps on the forum')`, [bob]);
  assert.equal(await db.one(user(bob), 'select is_staff()'), true);
  assert.equal(await db.one(user(bob), 'select is_admin()'), false);
  denied(await db.fails(user(bob), 'select admin_overview()'));
});

await ok('an account verified before its email was allow-listed becomes an admin when it\u2019s added', async () => {
  const late = await db.signUp('late.admin@example.test', 'lateadmin');
  assert.equal(await db.one(user(late), 'select is_admin()'), false);
  await db.sql(`insert into public.admin_allowlist (email) values ('late.admin@example.test')`);
  assert.equal(await db.one(user(late), 'select is_admin()'), true);
  const unverified = await db.signUp('late.mod@example.test', 'latemod', false);
  await db.sql(`insert into public.admin_allowlist (email, role) values ('late.mod@example.test', 'moderator')`);
  assert.equal(await db.one(user(unverified), 'select is_staff()'), false);
  denied(await db.fails(user(late), `select grant_allowlisted(null)`));
});

console.log('traffic');

interface TrafficAnswer { comparable: boolean; now: { site: number; game: number; members: number }; now_pages: { name: string; n: number }[]; visits: number; visits_before: number; games: number; views: number;
  series: { visits: number; views: number; games: number }[]; pages: { name: string; n: number }[]; sources: { name: string | null; n: number }[]; devices: { name: string; n: number }[] }
const V = (k: number) => `99999999-9999-4999-8999-${String(k).padStart(12, '0')}`;
const ping = (who: Parameters<typeof db.one>[0], visit: string, path: string, view = true, source: string | null = null, continued = false, device = 'phone') =>
  db.as(who, 'select traffic_ping($1, $2, $3, $4, $5, $6)', [visit, path, view, device, source, continued]);
const traffic = (range = '24h') => db.one<TrafficAnswer>(admin, 'select admin_traffic($1)', [range]);

await ok('visits, pages and the game are counted; a page still open adds nothing', async () => {
  await ping(anon, V(1), '/', true, 'Google.com');
  await ping(anon, V(1), '/news');
  await ping(anon, V(1), '/news', false);
  await ping(user(alice), V(2), '/play');
  await ping(anon, V(3), '/', true, null, true, 'computer'); // a reload: a page, not another visit
  const t = await traffic();
  assert.deepEqual([t.visits, t.views, t.games], [1, 3, 1]);
  assert.deepEqual(t.now, { site: 2, game: 1, members: 1 });
  assert.deepEqual(t.pages, [{ name: '/', n: 2 }, { name: '/news', n: 1 }]);
  assert.deepEqual(t.sources, [{ name: 'google.com', n: 1 }]);
  assert.deepEqual(t.devices, [{ name: 'phone', n: 1 }]);
  for (const [r, n] of [['24h', 24], ['7d', 7], ['30d', 30]] as const) {
    const s = (await traffic(r)).series;
    assert.equal(s.length, n, r);
    assert.deepEqual([s.at(-1)!.visits, s.at(-1)!.views, s.at(-1)!.games], [1, 3, 1], r);
  }
});

await ok('staff, admin pages, bad values and a visit never opened aren\u2019t counted', async () => {
  await ping(admin, V(10), '/');
  await ping(anon, V(11), '/admin/players');
  await ping(anon, V(12), '/news?email=someone@example.test');
  await ping(anon, V(13), 'javascript:alert(1)');
  await ping(anon, V(14), '/', true, null, false, 'toaster');
  await ping(anon, V(15), '/', false);
  await ping(anon, V(16), '/', true, '<b>not a site</b>');
  const t = await traffic();
  assert.equal(t.visits, 2);
  assert.deepEqual(t.sources.map((s) => s.name).sort(), ['google.com', null].sort());
});

await ok('traffic compares like with like, and people drop off once they leave', async () => {
  await db.sql(`insert into traffic_visits (id, started_at, last_seen, path, device) values ($1, now() - interval '30 hours', now() - interval '30 hours', '/', 'phone'), ($2, now() - interval '3 days', now() - interval '3 days', '/', 'phone')`, [V(20), V(21)]);
  const t = await traffic();
  assert.equal(t.comparable, true);
  assert.deepEqual([t.visits, t.visits_before], [2, 1]);
  await db.sql(`update traffic_visits set last_seen = now() - interval '3 minutes'`);
  assert.deepEqual((await traffic()).now, { site: 0, game: 0, members: 0 });
});

await ok('only admins see traffic, nobody reads the tables, and a flood is cut off', async () => {
  denied(await db.fails(anon, `select admin_traffic('24h')`));
  denied(await db.fails(user(bob), `select admin_traffic('24h')`));
  assert.match((await db.fails(admin, `select admin_traffic('all')`)) ?? '', /unknown range/);
  for (const who of [anon, user(bob), admin]) for (const tb of ['traffic_visits', 'traffic_views']) denied(await db.fails(who, `select * from ${tb}`));
  await db.sql(`insert into traffic_visits (id, path, device) select gen_random_uuid(), '/', 'phone' from generate_series(1, 3000)`);
  await ping(anon, V(30), '/');
  assert.equal((await db.sql('select 1 from traffic_visits where id = $1', [V(30)])).length, 0);
});

console.log('what the API can reach');

// Every function visitors and members may call, by name. A new one has to be added here on purpose: anything
// that takes another account's id, moves a balance or settles an order must never appear.
const ANON_FNS = ['can_read_category(text)', 'claim_licence_at_signup(uuid, text)', 'check_username(text)', 'has_game_access()', 'has_role(uuid, text)',
  'is_admin()', 'is_staff()', 'payments_enabled()',
  // The visitor counter: takes nothing about anyone and gives nothing back (migration 13).
  'traffic_ping(uuid, text, boolean, text, text, boolean)'];
const MEMBER_FNS = [...ANON_FNS, 'is_active()', 'my_entitlement()', 'my_gifts()', 'redeem_licence(text)', 'redeem_promo(text)',
  'forum_create_thread(text, text, text)', 'forum_delete_post(uuid)', 'forum_edit_post(uuid, text)', 'forum_react(uuid, text)',
  'forum_reply(uuid, text)', 'forum_report(uuid, text)', 'mod_remove_post(uuid, boolean, text)', 'mod_resolve_report(uuid, text)',
  'mod_thread(uuid, boolean, boolean, boolean, text)',
  // Admin functions start with require_admin(), tested above.
  'admin_adjust_wallet(uuid, text, bigint, text, text)', 'admin_audit(integer, integer, text)',
  'admin_find_licences(text, text, integer, integer)', 'admin_generate_licences(integer, text, text)',
  'admin_issue_licence(uuid, text, text)', 'admin_licence_history(uuid)', 'admin_overview()',
  'admin_revoke_licence(uuid, text)',
  'admin_save_promo(uuid, text, text, bigint, integer, integer, text, timestamp with time zone, timestamp with time zone, integer, integer, boolean)',
  'admin_search_users(text, integer, integer)', 'admin_set_account_status(uuid, text, text)',
  'admin_set_promo_active(uuid, boolean, text)', 'admin_set_role(uuid, text, boolean, text)', 'admin_traffic(text)', 'admin_user_detail(uuid)'];

await ok('visitors and members can call exactly the functions on the list', async () => {
  for (const [role, want] of [['anon', ANON_FNS], ['authenticated', MEMBER_FNS]] as const) {
    const got = (await db.sql<{ f: string }>(
      `select p.oid::regprocedure::text as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and has_function_privilege($1, p.oid, 'execute')`, [role])).map((r) => r.f);
    const norm = (s: string) => s.replace(/^public\./, '').replace(/,\s*/g, ',');
    assert.deepEqual(got.map(norm).sort(), want.map(norm).sort(), role);
  }
});

await ok('no table or view is writable by visitors or members', async () => {
  const w = await db.sql<{ t: string; r: string }>(
    `select c.relname t, r from pg_class c join pg_namespace n on n.oid = c.relnamespace, unnest(array['anon', 'authenticated']) r
     where n.nspname = 'public' and c.relkind in ('r', 'v')
       and (has_table_privilege(r, c.oid, 'insert') or has_table_privilege(r, c.oid, 'delete') or has_table_privilege(r, c.oid, 'truncate'))`);
  assert.deepEqual(w, []);
  const upd = await db.sql<{ t: string; col: string }>(
    `select table_name t, column_name col from information_schema.column_privileges
     where table_schema = 'public' and privilege_type = 'UPDATE' and grantee in ('anon', 'authenticated')`);
  assert.deepEqual(upd.map((u) => `${u.t}.${u.col}`), ['profiles.avatar_url']);
});

await ok('visitors and members can\u2019t read the settings table (migration 11)', async () => {
  denied(await db.fails(anon, 'select * from app_settings'));
  denied(await db.fails(user(bob), 'select * from app_settings'));
  // The store still learns whether it's open.
  assert.equal(typeof (await db.one(anon, 'select payments_enabled()')), 'boolean');
});

await ok('every security definer function pins its search_path', async () => {
  const loose = await db.sql<{ f: string }>(
    `select p.oid::regprocedure::text f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prosecdef
       and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')`);
  assert.deepEqual(loose, []);
});

console.log(`\n${passed} platform database checks passed`);
