/**
 * The game and your account (platform stage 6, docs/PLATFORM.md, The game and your account): the rules the game
 * API keeps (api/_lib/game.js) and the game's own start-up check (src/platform/account.ts), with no network.
 */
import assert from 'node:assert/strict';
import { bootVerdict, gateMessage, siteToken, SITE_SESSION_KEY } from '../src/platform/account';
// @ts-ignore plain JavaScript, run by Vercel as it is
import { checkSpend, gateOn, MAX_SPEND, verdict } from '../api/_lib/game.js';

let passed = 0;
const ok = (name: string, fn: () => void) => { fn(); passed++; console.log(`  ok   ${name}`); };

ok('the gate is off unless GAME_GATE_ENABLED is exactly "true"', () => {
  assert.equal(gateOn({}), false);
  assert.equal(gateOn({ GAME_GATE_ENABLED: '1' }), false);
  assert.equal(gateOn({ GAME_GATE_ENABLED: 'true' }), true);
});

ok('the server says who may play', () => {
  assert.equal(verdict({ gate: false, signedIn: false }), 'play');
  assert.equal(verdict({ gate: true, signedIn: false }), 'sign_in');
  assert.equal(verdict({ gate: true, signedIn: true, access: false, status: 'active' }), 'buy');
  assert.equal(verdict({ gate: true, signedIn: true, access: true, status: 'suspended' }), 'restricted');
  assert.equal(verdict({ gate: true, signedIn: true, access: true, status: 'active' }), 'play');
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

console.log(`\n${passed} game account checks passed`);
