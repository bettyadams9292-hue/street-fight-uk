// POST /api/game/transaction: the game spends cash or lives from the wallet.
// Body { currency: 'cash' | 'lives', amount: negative whole number, reason, key }. `key` is the game's own id for
// this spend: sending the same key again returns the first answer and changes nothing. Only spends (amount below
// zero), only for accounts with access to the game, never below zero (game_spend, migration 9).
import { caller, readBody, reply, serviceRpc, settings } from '../_lib/server.js';
import { checkSpend } from '../_lib/game.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return reply(res, 405, { error: 'method_not_allowed' });
  const s = settings();
  if (!s.supabaseUrl || !s.serviceKey) return reply(res, 503, { error: 'not_configured' });
  let body;
  try {
    body = JSON.parse(await readBody(req));
  } catch {
    return reply(res, 400, { error: 'bad_request' });
  }
  const check = checkSpend(body);
  if (!check.ok) return reply(res, 400, { error: check.error });
  try {
    const who = await caller(s, req);
    if (!who) return reply(res, 401, { error: 'not_signed_in' });
    const { currency, amount, reason, key } = check.spend;
    // game_spend (migration 9) checks it all again in the database: spends only, access, the key, never below zero.
    const tx = await serviceRpc(s, 'game_spend', { p_user: who.id, p_currency: currency, p_amount: amount, p_reason: reason, p_key: key });
    return reply(res, 200, { ok: true, currency: tx.currency, amount: tx.amount, balance: tx.balance_after, at: tx.created_at });
  } catch (e) {
    const msg = String(e.message);
    if (/insufficient/.test(msg)) return reply(res, 409, { error: 'insufficient' });
    if (/no_game_access/.test(msg)) return reply(res, 403, { error: 'no_game_access' });
    return reply(res, 502, { error: 'database_unreachable' });
  }
}
