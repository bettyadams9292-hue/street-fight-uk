// The /play gate (Vercel Routing Middleware, runs before anything it matches is sent). Three modes (gateMode):
//   - account (the default, Leeko 22 Dec 2026): the 2D game is free, but you play on a Hard Graft account. Signed in
//     with an account in good standing (my_entitlement: status 'active') gets in; a suspended one goes to /account.
//   - paid (GAME_PAYWALL=true in Vercel): as account, and the account must own the game (has_game_access).
//   - open (GAME_OPEN=true): no gate at all.
// GAME_GATE_ENABLED, the old switch, is still set in Vercel and ignored. docs/PLATFORM.md (The game and your account) and
// docs/SECURITY.md (Can someone play without paying?).
//
// On, it guards two things:
//   1. The game's page (/play and anything under it). The website keeps the visitor's session in the hg_session
//      cookie; the database's own has_game_access() checks it. An account with access gets the page and a short-lived
//      signed pass (the hg_play cookie, HttpOnly, signed with a server secret). Everyone else is sent to log in or to
//      the store.
//   2. The game's code (the scripts under /assets/). It only goes to a browser holding a valid pass, so the game
//      can't be started by loading its script from another page. The pass is checked here with no database call, so
//      the code still loads fast. Models, textures, sounds and styles stay public files: without the code they're
//      just pictures and sounds.
//
// It fails closed on anything a visitor can send (a missing, malformed or rejected session or pass) and open only
// when our own side is down or not set up (the database not answering, settings missing), so an outage never
// locks paying players out. GAME_GATE_STRICT=true makes it fail closed then too.

export const config = { matcher: ['/play', '/play/', '/play/:path*', '/assets/:path*'] };

/** How long a pass lasts. A licence that's revoked stops working at the latest this long after. */
export const PASS_SECONDS = 24 * 60 * 60;
const PASS_COOKIE = 'hg_play';
const SESSION_COOKIE = 'hg_session';
/** The game's code: what the pass guards under /assets/. */
const CODE = /\.(?:m?js|wasm|map)$/i;
const JWT = /^[A-Za-z0-9_-]{2,2048}\.[A-Za-z0-9_-]{2,4096}\.[A-Za-z0-9_-]{2,1024}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function cookie(header, name) {
  for (const part of String(header ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k !== name) continue;
    try {
      return decodeURIComponent(v.join('='));
    } catch {
      return '';
    }
  }
  return '';
}

const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function jwtSubject(token) {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const sub = JSON.parse(atob(part + '='.repeat((4 - (part.length % 4)) % 4))).sub;
    return typeof sub === 'string' && UUID.test(sub) ? sub.toLowerCase() : null;
  } catch {
    return null;
  }
}

/** The secret passes are signed with: GAME_GATE_SECRET, else the service key (never sent anywhere). */
function secretOf(env) {
  return env.GAME_GATE_SECRET || env.SUPABASE_SERVICE_ROLE_KEY || '';
}

async function hmac(secret, text) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(`hg-play-pass:${secret}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text)));
}

/** A pass for this account: v1.<user id>.<expires, seconds>.<signature>. */
export async function makePass(userId, secret, now = Date.now()) {
  const body = `v1.${userId}.${Math.floor(now / 1000) + PASS_SECONDS}`;
  return `${body}.${await hmac(secret, body)}`;
}

/** True if the pass is ours, unchanged and not run out. Compared in constant time. */
export async function passValid(pass, secret, now = Date.now()) {
  if (!pass || !secret || pass.length > 200) return false;
  const parts = pass.split('.');
  if (parts.length !== 4 || parts[0] !== 'v1' || !UUID.test(parts[1]) || !/^\d{1,12}$/.test(parts[2])) return false;
  if (Number(parts[2]) * 1000 <= now) return false;
  const want = await hmac(secret, parts.slice(0, 3).join('.'));
  const got = parts[3];
  if (got.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ got.charCodeAt(i);
  return diff === 0;
}

const passCookie = (value, maxAge) => `${PASS_COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;

/** Let the request through, adding headers to the response (what @vercel/functions' next() does). */
function next(headers = {}) {
  return new Response(null, { headers: { 'x-middleware-next': '1', ...headers } });
}

function refuse(status, text, extra = {}) {
  return new Response(text, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...extra } });
}

/**
 * May the account behind this session token play? 'yes', 'no' (paid: no licence), 'suspended', 'signed_out', or
 * 'unknown' (our side down).
 */
async function access(env, token, fetcher, paid) {
  const base = env.SUPABASE_URL;
  const key = env.SUPABASE_ANON_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) return 'unknown';
  try {
    const res = await fetcher(`${base}/rest/v1/rpc/${paid ? 'has_game_access' : 'my_entitlement'}`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
      signal: AbortSignal.timeout(4000),
    });
    if (res.status >= 500) return 'unknown';
    if (!res.ok) return 'signed_out'; // 401 and every other refusal: a token we can't vouch for.
    const body = await res.json();
    if (paid) return body === true ? 'yes' : 'no';
    if (!body || typeof body !== 'object' || !body.user_id) return 'signed_out';
    return body.status === 'active' ? 'yes' : 'suspended';
  } catch {
    return 'unknown';
  }
}

/** 'open' (no gate), 'account' (sign in to play; the default) or 'paid' (sign in and own the game). */
export function gateMode(env) {
  if (env.GAME_OPEN === 'true') return 'open';
  return env.GAME_PAYWALL === 'true' ? 'paid' : 'account';
}

export default async function middleware(request, { env = process.env, fetcher = fetch, now = Date.now() } = {}) {
  const mode = gateMode(env);
  if (mode === 'open') return;
  const url = new URL(request.url);
  const path = url.pathname;
  const strict = env.GAME_GATE_STRICT === 'true';
  const secret = secretOf(env);
  const cookies = request.headers.get('cookie');

  // The game's code: only with a valid pass.
  if (path.startsWith('/assets/')) {
    if (!CODE.test(path)) return;
    if (!secret) return strict ? refuse(403, 'Log in to play Hard Graft.') : undefined;
    return (await passValid(cookie(cookies, PASS_COOKIE), secret, now)) ? undefined : refuse(403, 'Log in to play Hard Graft.');
  }

  // The game's page.
  const to = (where) => new Response(null, {
    status: 307,
    headers: { Location: new URL(where, url).href, 'Cache-Control': 'no-store', 'Set-Cookie': passCookie('', 0) },
  });
  const token = cookie(cookies, SESSION_COOKIE);
  if (!token || !JWT.test(token)) return to('/login?next=%2Fplay');
  const userId = jwtSubject(token);
  if (!userId) return to('/login?next=%2Fplay');

  const verdict = await access(env, token, fetcher, mode === 'paid');
  if (verdict === 'signed_out') return to('/login?next=%2Fplay');
  if (verdict === 'no') return to('/store?need=game');
  if (verdict === 'suspended') return to('/account');
  if (verdict === 'unknown') {
    if (strict) return refuse(503, 'Hard Graft can\u2019t check your account right now. Try again in a minute.', { 'Retry-After': '60' });
    // Our side is down: let the game load rather than shut everyone out, with a pass so its code loads too.
  }
  const headers = { 'Cache-Control': 'private, no-store' };
  if (secret) headers['Set-Cookie'] = passCookie(await makePass(userId, secret, now), PASS_SECONDS);
  return next(headers);
}
