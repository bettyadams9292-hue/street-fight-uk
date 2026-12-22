// The rules the game API keeps, as plain functions with no network, so tests/gameApi.test.ts can check them.
// docs/PLATFORM.md, The game and your account.

/** The `/play` paywall is off until the owner switches it on in Vercel (GAME_PAYWALL=true). The 2D game is free. */
export function gateOn(env = process.env) {
  return env.GAME_PAYWALL === 'true';
}

/** The biggest single spend the game may ask for. */
export const MAX_SPEND = { cash: 1_000_000, lives: 10 };

/**
 * Checks a spend the game sends. The game may only take away from the wallet, never add to it: rewards come from
 * the server's own reasons (the store, promo codes, an admin), so a tampered client can't pay itself.
 * Returns { ok: true, spend } or { ok: false, error }.
 */
export function checkSpend(body) {
  if (!body || typeof body !== 'object') return { ok: false, error: 'bad_request' };
  const { currency, amount, reason, key } = body;
  if (currency !== 'cash' && currency !== 'lives') return { ok: false, error: 'unknown_currency' };
  if (!Number.isSafeInteger(amount) || amount >= 0) return { ok: false, error: 'spend_only' };
  if (-amount > MAX_SPEND[currency]) return { ok: false, error: 'too_large' };
  if (typeof key !== 'string' || !/^[A-Za-z0-9_.:-]{8,80}$/.test(key)) return { ok: false, error: 'bad_key' };
  const why = typeof reason === 'string' ? reason.trim().slice(0, 120) : '';
  if (why.length < 3) return { ok: false, error: 'reason_required' };
  return { ok: true, spend: { currency, amount, reason: why, key: `game:${key}` } };
}

/** What the game should do with a session answer. */
export function verdict({ signedIn, access, status, gate }) {
  if (!gate) return 'play';
  if (!signedIn) return 'sign_in';
  if (status && status !== 'active') return 'restricted';
  return access ? 'play' : 'buy';
}
