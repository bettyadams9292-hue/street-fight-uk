// GET /api/game/wallet: the signed-in player's cash and lives, and their last 20 movements.
import { caller, reply, serviceSelect, settings } from '../_lib/server.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return reply(res, 405, { error: 'method_not_allowed' });
  const s = settings();
  if (!s.supabaseUrl || !s.serviceKey) return reply(res, 503, { error: 'not_configured' });
  try {
    const who = await caller(s, req);
    if (!who) return reply(res, 401, { error: 'not_signed_in' });
    const [w] = await serviceSelect(s, 'wallets', `select=cash,lives,updated_at&user_id=eq.${who.id}`);
    const recent = await serviceSelect(s, 'wallet_transactions',
      `select=currency,amount,balance_after,kind,reason,created_at&user_id=eq.${who.id}&order=created_at.desc&limit=20`);
    return reply(res, 200, { cash: w?.cash ?? 0, lives: w?.lives ?? 0, updatedAt: w?.updated_at ?? null, recent });
  } catch {
    return reply(res, 502, { error: 'database_unreachable' });
  }
}
