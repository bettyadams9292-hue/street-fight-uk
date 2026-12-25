/**
 * The game and your account (platform stage 6, docs/PLATFORM.md, The game and your account): the rules the game
 * API keeps (api/_lib/game.js) and the game's own start-up check (src/platform/account.ts), with no network.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as site from '../website/src/config';
import * as counter from '../src/platform/traffic';
import { alreadyPlayed } from '../src/platform/played';
import { SAVE_KEYS } from '../website/src/lib/played';
import { bootVerdict, gateMessage, siteToken, SITE_SESSION_KEY } from '../src/platform/account';
// @ts-ignore plain JavaScript, run by Vercel as it is
import gate, { cookie, makePass, passValid, PASS_SECONDS, config as gateConfig } from '../middleware.js';
// @ts-ignore plain JavaScript, run by Vercel as it is
import { checkSpend, gateMode, gateOn, MAX_SPEND, verdict } from '../api/_lib/game.js';

let passed = 0;
const ok = (name: string, fn: () => void) => { fn(); passed++; console.log(`  ok   ${name}`); };

ok('the gate asks for an account by default, a licence only with GAME_PAYWALL, nothing with GAME_OPEN', () => {
  assert.equal(gateMode({}), 'account');
  assert.equal(gateMode({ GAME_GATE_ENABLED: 'true' }), 'account', 'the old switch changes nothing');
  assert.equal(gateMode({ GAME_PAYWALL: '1' }), 'account');
  assert.equal(gateMode({ GAME_PAYWALL: 'true' }), 'paid');
  assert.equal(gateMode({ GAME_OPEN: 'true', GAME_PAYWALL: 'true' }), 'open');
  assert.equal(gateOn({}), true);
  assert.equal(gateOn({ GAME_OPEN: 'true' }), false);
});

ok('the game and the website count visits to the same place, on the same addresses', () => {
  assert.equal(counter.SUPABASE_URL, site.SUPABASE_URL);
  assert.equal(counter.SUPABASE_KEY, site.SUPABASE_KEY);
  assert.deepEqual(counter.TRAFFIC_HOSTS, site.TRAFFIC_HOSTS);
});

ok('the server says who may play', () => {
  assert.equal(verdict({ gate: false, signedIn: false }), 'play');
  assert.equal(verdict({ gate: true, signedIn: false }), 'sign_in');
  assert.equal(verdict({ gate: true, signedIn: true, access: false, status: 'active' }), 'buy');
  assert.equal(verdict({ gate: true, signedIn: true, access: true, status: 'suspended' }), 'restricted');
  assert.equal(verdict({ gate: true, signedIn: true, access: true, status: 'active' }), 'play');
  // The free 2D game: signed in is enough, without a licence; signed out or suspended still isn't.
  assert.equal(verdict({ gate: true, paid: false, signedIn: true, access: false, status: 'active' }), 'play');
  assert.equal(verdict({ gate: true, paid: false, signedIn: false }), 'sign_in');
  assert.equal(verdict({ gate: true, paid: false, signedIn: true, access: false, status: 'suspended' }), 'restricted');
});

ok('the game can only spend: never add, never zero, never fractions, never past the cap', () => {
  const good = { currency: 'cash', amount: -50, reason: 'Bail', key: 'save1-bail-0001' };
  assert.deepEqual(checkSpend(good), { ok: true, spend: { currency: 'cash', amount: -50, reason: 'Bail', key: 'game:save1-bail-0001' } });
  assert.equal(checkSpend({ ...good, amount: 50 }).error, 'spend_only');
  assert.equal(checkSpend({ ...good, amount: 0 }).error, 'spend_only');
  assert.equal(checkSpend({ ...good, amount: -1.5 }).error, 'spend_only');
  assert.equal(checkSpend({ ...good, currency: 'gold' }).error, 'unknown_currency');
  assert.equal(checkSpend({ ...good, currency: 'lives', amount: -(MAX_SPEND.lives + 1) }).error, 'too_large');
  assert.equal(checkSpend({ ...good, key: 'short' }).error, 'bad_key');
  assert.equal(checkSpend({ ...good, key: 'has spaces in it' }).error, 'bad_key');
  assert.equal(checkSpend({ ...good, reason: ' ' }).error, 'reason_required');
  assert.equal(checkSpend(null).error, 'bad_request');
});

ok('the game reads the site\u2019s login, and ignores one that\u2019s missing, broken or run out', () => {
  const store = (v: string | null) => ({ getItem: (k: string) => (k === SITE_SESSION_KEY ? v : null) });
  const now = Date.UTC(2026, 11, 20);
  assert.equal(siteToken(store(JSON.stringify({ access_token: 'abc', expires_at: now / 1000 + 600 })), now), 'abc');
  assert.equal(siteToken(store(JSON.stringify({ access_token: 'abc', expires_at: now / 1000 - 1 })), now), null);
  assert.equal(siteToken(store(null), now), null);
  assert.equal(siteToken(store('{not json'), now), null);
  assert.equal(siteToken(store(JSON.stringify({ expires_at: 9e9 })), now), null);
  assert.equal(siteToken(null, now), null);
});

ok('the website knows a save when it sees one, and the game only notes "played" on an account that lacks it', () => {
  const store = readFileSync(new URL('../src/save/SaveStore.ts', import.meta.url), 'utf8');
  assert.match(store, /slot === 1 \? 'sfuk\.save\.v3' : `sfuk\.save\.v3\.s\$\{slot\}`/);
  assert.match(store, /V2_MAIN = 'sfuk\.save\.v2'/);
  assert.deepEqual(SAVE_KEYS, ['sfuk.save.v3', 'sfuk.save.v3.s2', 'sfuk.save.v3.s3', 'sfuk.save.v2']);
  const has = (v: string | null) => alreadyPlayed({ getItem: () => v });
  assert.equal(has(JSON.stringify({ user: { played: true } })), true);
  assert.equal(has(JSON.stringify({ user: { username: 'BevO' } })), false);
  assert.equal(has('{broken'), false);
  assert.equal(has(null), false);
});

ok('the game starts unless the gate is on and the server says otherwise', () => {
  assert.equal(bootVerdict(null), 'play');
  assert.equal(bootVerdict('<html>'), 'play');
  assert.equal(bootVerdict({ gate: false, verdict: 'sign_in' }), 'play');
  assert.equal(bootVerdict({ gate: true, verdict: 'sign_in' }), 'sign_in');
  assert.equal(bootVerdict({ gate: true, verdict: 'buy' }), 'buy');
  assert.equal(bootVerdict({ gate: true, verdict: 'restricted' }), 'restricted');
  assert.equal(bootVerdict({ gate: true, verdict: 'something new' }), 'play');
});

ok('each way of being turned away says why and offers somewhere to go on the site', () => {
  for (const v of ['sign_in', 'buy', 'restricted'] as const) {
    const m = gateMessage(v);
    assert.ok(m.title && m.text.length > 20);
    assert.ok(m.actions.length >= 1 && m.actions.every(([l, href]) => l && href.startsWith('/') && !href.startsWith('/play')));
  }
  assert.equal(gateMessage('sign_in').actions[0][1], '/login?next=%2Fplay');
});

// ---- The /play gate (middleware.js), run against fake requests with no network. docs/SECURITY.md.
const aok = async (name: string, fn: () => Promise<void>) => { await fn(); passed++; console.log(`  ok   ${name}`); };
const USER = '0b7e0a6c-1c2d-4e5f-8a9b-0c1d2e3f4a5b';
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const JWT_FOR = (sub: string) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, role: 'authenticated' })}.c2lnbmF0dXJl`;
const ON = { GAME_PAYWALL: 'true', SUPABASE_URL: 'https://db.example', SUPABASE_ANON_KEY: 'pk', GAME_GATE_SECRET: 'test-secret' };
const ENTRY = '/assets/index-DGrMjbXA.js';
/** A database that answers has_game_access as given (or with a status), and counts calls. */
const db = (answer: boolean | number | object) => {
  const f = async (_url: string, init: { headers: Record<string, string> }) => {
    f.calls++;
    new Headers(init.headers); // the real fetch refuses a header it can't send
    return typeof answer === 'number' ? new Response('{}', { status: answer }) : new Response(JSON.stringify(answer), { status: 200 });
  };
  f.calls = 0;
  return f;
};
const ask = async (path: string, cookies: string, env: Record<string, string>, fetcher = db(true)) =>
  (await gate(new Request(`https://hardgraftuk.co.uk${path}`, { headers: cookies ? { cookie: cookies } : {} }), { env, fetcher })) as Response | undefined;
const served = (r: Response | undefined) => r === undefined || r.headers.get('x-middleware-next') === '1';
const passFrom = (r: Response | undefined) => /hg_play=([^;]*)/.exec(r?.headers.get('set-cookie') ?? '')?.[1] ?? '';

await aok('GAME_OPEN: the middleware changes nothing, page or code', async () => {
  for (const p of ['/play', '/play/index.html', ENTRY]) assert.equal(await ask(p, '', { GAME_OPEN: 'true' }), undefined);
  assert.equal(await ask('/play', 'hg_session=%E2%82%AC', { ...ON, GAME_OPEN: 'true' }), undefined);
});

// Production as it is: the old switch on, no paywall. The 2D game is free, played on an account.
const FREE = { GAME_GATE_ENABLED: 'true', SUPABASE_URL: 'https://db.example', SUPABASE_ANON_KEY: 'pk', GAME_GATE_SECRET: 'test-secret' };
const member = (status: string) => db({ user_id: USER, status, owns_game: false, game_access: false });

await aok('free 2D: no account, a broken session or a forged one goes to log in, and the code stays locked', async () => {
  for (const c of ['', 'hg_session=junk', 'hg_session=%E2%82%AC']) {
    const r = await ask('/play', c, FREE, member('active'));
    assert.equal(r!.status, 307);
    assert.match(r!.headers.get('location')!, /\/login\?next=%2Fplay$/);
  }
  assert.match((await ask('/play', `hg_session=${JWT_FOR(USER)}`, FREE, db(401)))!.headers.get('location')!, /\/login/);
  assert.match((await ask('/play', `hg_session=${JWT_FOR(USER)}`, FREE, db({ user_id: null, status: null })))!.headers.get('location')!, /\/login/);
  assert.equal((await ask(ENTRY, '', FREE))?.status, 403);
});

await aok('free 2D: any signed-in account in good standing plays, with no licence, and gets a pass for the code', async () => {
  const fetcher = member('active');
  const r = await ask('/play', `hg_session=${JWT_FOR(USER)}`, FREE, fetcher);
  assert.ok(served(r));
  assert.equal(fetcher.calls, 1);
  const pass = passFrom(r);
  assert.ok(await passValid(pass, 'test-secret'));
  assert.equal(await ask(ENTRY, `hg_play=${pass}`, FREE), undefined);
});

await aok('free 2D: a suspended account goes to its account page', async () => {
  const r = await ask('/play', `hg_session=${JWT_FOR(USER)}`, FREE, member('suspended'));
  assert.equal(r!.status, 307);
  assert.match(r!.headers.get('location')!, /\/account$/);
  assert.equal(passFrom(r), '');
});

await aok('gate on: it covers the page and the game\u2019s code', () => {
  assert.ok(gateConfig.matcher.includes('/play') && gateConfig.matcher.includes('/play/:path*') && gateConfig.matcher.includes('/assets/:path*'));
  return Promise.resolve();
});

await aok('gate on: no session, a broken one or a forged one never gets /play, /play/index.html or the game\u2019s script', async () => {
  for (const p of ['/play', '/play/', '/play/index.html', '/play?from=menu', '/play/index.html?x=1']) {
    for (const c of ['', 'hg_session=junk', 'hg_session=%E2%82%AC', 'hg_session=%0A', 'hg_session=%ZZ', `hg_session=${'a'.repeat(9000)}`]) {
      const r = await ask(p, c, ON);
      assert.ok(!served(r), `${p} with ${c.slice(0, 30)} was served`);
      assert.equal(r!.status, 307);
      assert.match(r!.headers.get('location')!, /\/login\?next=%2Fplay$/);
    }
    // A well-formed token the database rejects (forged, run out): to log in.
    const r = await ask(p, `hg_session=${JWT_FOR(USER)}`, ON, db(401));
    assert.equal(r!.status, 307);
    assert.match(r!.headers.get('location')!, /\/login/);
  }
  for (const c of ['', 'hg_session=junk', `hg_session=${JWT_FOR(USER)}`, 'hg_play=v1.x.1.y', `hg_play=v1.${USER}.9999999999.forged`]) {
    const r = await ask(ENTRY, c, ON);
    assert.equal(r?.status, 403, `${ENTRY} with ${c} was served`);
  }
  assert.equal((await ask('/assets/buildWorker-DLYvZ4Pr.js', '', ON))?.status, 403);
  assert.equal((await ask('/assets/index-DGrMjbXA.js.map', '', ON))?.status, 403);
});

await aok('gate on: a signed-in account without the game goes to the store, with no pass', async () => {
  const r = await ask('/play', `hg_session=${JWT_FOR(USER)}`, ON, db(false));
  assert.equal(r!.status, 307);
  assert.match(r!.headers.get('location')!, /\/store\?need=game$/);
  assert.equal(passFrom(r), '');
});

await aok('gate on: an owner gets the page and a signed pass that opens the game\u2019s code', async () => {
  const fetcher = db(true);
  const r = await ask('/play', `hg_session=${JWT_FOR(USER)}`, ON, fetcher);
  assert.ok(served(r));
  assert.equal(fetcher.calls, 1);
  const setCookie = r!.headers.get('set-cookie')!;
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /Secure/);
  assert.match(setCookie, /SameSite=Lax/);
  const pass = passFrom(r);
  assert.ok(await passValid(pass, 'test-secret'));
  const code = db(true);
  assert.equal(await ask(ENTRY, `hg_play=${pass}`, ON, code), undefined);
  assert.equal(code.calls, 0, 'the code is checked without asking the database');
  // Models, textures, sounds and styles are public files.
  assert.equal(await ask('/assets/index-DMQsf2_R.css', '', ON), undefined);
});

await aok('a pass can\u2019t be forged, edited, moved to another account or kept past its time', async () => {
  const pass = await makePass(USER, 'test-secret', 1_000_000_000_000);
  assert.ok(await passValid(pass, 'test-secret', 1_000_000_000_000));
  assert.equal(await passValid(pass, 'other-secret', 1_000_000_000_000), false);
  assert.equal(await passValid(pass, 'test-secret', 1_000_000_000_000 + (PASS_SECONDS + 1) * 1000), false);
  const [v, , exp, sig] = pass.split('.');
  assert.equal(await passValid(`${v}.11111111-2222-4333-8444-555555555555.${exp}.${sig}`, 'test-secret', 1_000_000_000_000), false);
  assert.equal(await passValid(`${v}.${USER}.${Number(exp) + 99999}.${sig}`, 'test-secret', 1_000_000_000_000), false);
  assert.equal(await passValid('', 'test-secret'), false);
});

await aok('our own side down: the game still loads (unless GAME_GATE_STRICT), but only for a real-looking session', async () => {
  const token = `hg_session=${JWT_FOR(USER)}`;
  assert.ok(served(await ask('/play', token, ON, db(503))));
  assert.equal((await ask('/play', token, { ...ON, GAME_GATE_STRICT: 'true' }, db(503)))!.status, 503);
  assert.equal((await ask('/play', 'hg_session=%E2%82%AC', ON, db(503)))!.status, 307);
  // Settings missing: never lock people out over our own mistake.
  assert.ok(served(await ask('/play', token, { GAME_PAYWALL: 'true', GAME_GATE_SECRET: 's' })));
});

await aok('cookies are read safely', () => {
  assert.equal(cookie('a=1; hg_session=abc%2Edef', 'hg_session'), 'abc.def');
  assert.equal(cookie('hg_session=%ZZ', 'hg_session'), '');
  assert.equal(cookie(null, 'hg_session'), '');
  return Promise.resolve();
});

console.log(`\n${passed} game account checks passed`);
