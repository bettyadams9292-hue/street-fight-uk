// GET /api/game/session: who's playing and whether they may. Send the site's session as `Authorization: Bearer`.
// Answers { gate, signedIn, userId, verified, owns, access, status, verdict } (docs/PLATFORM.md).
import { caller, reply, serviceSelect, settings } from '../_lib/server.js';
import { gateMode, gateOn, verdict } from '../_lib/game.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return reply(res, 405, { error: 'method_not_allowed' });
  const gate = gateOn();
  const paid = gateMode() === 'paid';
  const s = settings();
  if (!s.supabaseUrl || !s.serviceKey) return reply(res, 200, { gate, signedIn: false, verdict: verdict({ gate, signedIn: false }), offline: true });
  try {
    const who = await caller(s, req);
    if (!who) return reply(res, 200, { gate, signedIn: false, verdict: verdict({ gate, signedIn: false }) });
    const [profile] = await serviceSelect(s, 'profiles', `select=status&id=eq.${who.id}`);
    const licences = await serviceSelect(s, 'game_licenses', `select=id&owner_id=eq.${who.id}&status=eq.redeemed&limit=1`);
    const status = profile?.status ?? 'active';
    const owns = licences.length > 0;
    const access = owns && status === 'active';
    return reply(res, 200, { gate, signedIn: true, userId: who.id, verified: who.verified, owns, access, status, verdict: verdict({ gate, paid, signedIn: true, access, status }) });
  } catch {
    return reply(res, 502, { error: 'database_unreachable' });
  }
}
