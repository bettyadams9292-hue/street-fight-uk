/**
 * Accounts: a small client for Supabase Auth and the database's functions, written against their REST endpoints so
 * the site keeps to no runtime packages (docs/WEBSITE.md). The session lives in localStorage and is refreshed before
 * it runs out. Everything that matters is decided in the database (docs/PLATFORM.md): this only asks.
 *
 * Email links (verification, password reset) come back to the site with the session in the address's #fragment;
 * `init` reads it before the router starts and takes it out of the address bar.
 */
import { SUPABASE_KEY, SUPABASE_URL } from '../config.js';
import { Emitter, load, save } from './store.js';

export interface AuthUser {
  id: string;
  email: string;
  verified: boolean;
  username: string;
  /** They've started the 2D game on some device (lib/played.ts). Missing from a login kept before 25 Dec 2026. */
  played?: boolean;
}

interface Session {
  access_token: string;
  refresh_token: string;
  /** Seconds since 1970. */
  expires_at: number;
  user: AuthUser;
}

/** What an email link said when it brought someone back. */
export type Arrival = { kind: 'verified' | 'recovery' | 'error'; message?: string } | null;

export class AuthError extends Error {
  constructor(message: string, readonly code = '') {
    super(message);
  }
}

const KEY = 'auth';
let session: Session | null = load<Session | null>(KEY, null);
let refreshing: Promise<void> | null = null;
export const authChanged = new Emitter<AuthUser | null>();
export let arrival: Arrival = null;
/** Settles once the session restored at load (or brought by an email link) is checked. */
export let ready: Promise<void> = Promise.resolve();

export const currentUser = (): AuthUser | null => session?.user ?? null;

function keep(s: Session | null): void {
  session = s;
  save(KEY, s);
  if (s) save('member', true); // lib/join.ts: this browser's had an account, so don't ask it to make one
  passToGame(s);
  authChanged.emit(s?.user ?? null);
}

/**
 * The game at /play is a separate page, and when the owner switches its gate on (docs/PLATFORM.md, The game and your
 * account) the server checks who's asking before sending it. This cookie carries the session there; it's the same
 * short-lived token the site already holds, refreshed with it, and cleared on log-out. It's only sent to /play (the
 * only place that reads it), never with the site's other requests. docs/SECURITY.md.
 */
function passToGame(s: Session | null): void {
  try {
    const secure = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = s
      ? `hg_session=${encodeURIComponent(s.access_token)}; Path=/play; Max-Age=${Math.max(0, Math.floor(s.expires_at - Date.now() / 1000))}; SameSite=Lax${secure}`
      : `hg_session=; Path=/play; Max-Age=0; SameSite=Lax${secure}`;
    // Before 22 Dec 2026 it was sent everywhere (Path=/): take that copy away.
    document.cookie = `hg_session=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
  } catch {
    /* cookies blocked: the gate sends them to log in */
  }
}

function toUser(u: Record<string, any>): AuthUser {
  return {
    id: u.id,
    email: u.email ?? '',
    verified: !!u.email_confirmed_at,
    username: u.user_metadata?.username ?? '',
    played: u.user_metadata?.played === true,
  };
}

function fromToken(t: Record<string, any>): Session {
  return {
    access_token: t.access_token,
    refresh_token: t.refresh_token,
    expires_at: t.expires_at ?? Math.floor(Date.now() / 1000) + Number(t.expires_in ?? 3600),
    user: toUser(t.user),
  };
}

/** Where email links send people back to: this site, on the page that finishes the job. */
export const backTo = (path: string): string => new URL(path, location.origin).href;

async function call(path: string, init: RequestInit & { auth?: boolean } = {}): Promise<any> {
  const headers: Record<string, string> = { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' };
  if (init.auth !== false && session) {
    await fresh();
    if (session) headers.Authorization = `Bearer ${session.access_token}`;
  }
  let res: Response;
  try {
    res = await fetch(SUPABASE_URL + path, { ...init, headers: { ...headers, ...(init.headers as Record<string, string>) } });
  } catch {
    throw new AuthError('We couldn\u2019t reach the server. Check your connection and try again.', 'network');
  }
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const code = body?.error_code ?? body?.code ?? String(res.status);
    const msg = body?.msg ?? body?.error_description ?? body?.message ?? 'Something went wrong. Try again.';
    if (res.status === 401 && session && init.auth !== false && /jwt|token/i.test(String(msg))) keep(null);
    throw new AuthError(String(msg), String(code));
  }
  return body;
}

/** Refresh the session if it has under a minute left. */
async function fresh(): Promise<void> {
  if (!session || session.expires_at - Date.now() / 1000 > 60) return;
  refreshing ??= (async () => {
    try {
      const t = await call('/auth/v1/token?grant_type=refresh_token', {
        method: 'POST', auth: false, body: JSON.stringify({ refresh_token: session!.refresh_token }),
      });
      keep(fromToken(t));
    } catch {
      keep(null);
    } finally {
      refreshing = null;
    }
  })();
  await refreshing;
}

/** Read an email link's #fragment, if this visit came from one, and set up the session. Call before routing. */
export function init(): void {
  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.get('error') || hash.get('error_description')) {
    const code = hash.get('error_code') ?? '';
    arrival = {
      kind: 'error',
      message: code === 'otp_expired'
        ? 'That link has run out or has already been used. Log in, or ask for a new one.'
        : (hash.get('error_description') ?? 'That link didn\u2019t work.').replace(/\+/g, ' '),
    };
    history.replaceState(null, '', location.pathname + location.search);
  } else if (hash.get('access_token') && hash.get('refresh_token')) {
    const type = hash.get('type');
    history.replaceState(null, '', location.pathname + location.search);
    session = {
      access_token: hash.get('access_token')!,
      refresh_token: hash.get('refresh_token')!,
      expires_at: Number(hash.get('expires_at')) || Math.floor(Date.now() / 1000) + Number(hash.get('expires_in') ?? 3600),
      user: { id: '', email: '', verified: false, username: '' },
    };
    arrival = { kind: type === 'recovery' ? 'recovery' : 'verified' };
    // The fragment has no user in it: fetch who this is.
    ready = call('/auth/v1/user').then((u) => keep({ ...session!, user: toUser(u) })).catch(() => keep(null));
  } else if (session) {
    save('member', true);
    ready = fresh().then(() => passToGame(session));
  }
  // Another tab signed in or out.
  addEventListener('storage', (e) => {
    if (e.key?.endsWith(KEY)) {
      session = load<Session | null>(KEY, null);
      authChanged.emit(session?.user ?? null);
    }
  });
}

/** The arrival message once, for the page that shows it. */
export function takeArrival(): Arrival {
  const a = arrival;
  arrival = null;
  return a;
}

export interface SignUpResult {
  user: AuthUser | null;
  /** True when the account can be used now (email confirmation off); false when a link has been emailed. */
  signedIn: boolean;
}

export async function signUp(email: string, password: string, username: string): Promise<SignUpResult> {
  const r = await call(`/auth/v1/signup?redirect_to=${encodeURIComponent(backTo('/account'))}`, {
    method: 'POST', auth: false, body: JSON.stringify({ email, password, data: { username } }),
  });
  if (r?.access_token) {
    keep(fromToken(r));
    return { user: session!.user, signedIn: true };
  }
  const u = r?.user ?? r;
  return { user: u?.id ? toUser(u) : null, signedIn: false };
}

export async function signIn(email: string, password: string): Promise<AuthUser> {
  const t = await call('/auth/v1/token?grant_type=password', { method: 'POST', auth: false, body: JSON.stringify({ email, password }) });
  keep(fromToken(t));
  return session!.user;
}

export async function signOut(): Promise<void> {
  try {
    if (session) await call('/auth/v1/logout', { method: 'POST' });
  } catch {
    /* signed out here either way */
  }
  keep(null);
}

export async function sendReset(email: string): Promise<void> {
  await call(`/auth/v1/recover?redirect_to=${encodeURIComponent(backTo('/reset'))}`, { method: 'POST', auth: false, body: JSON.stringify({ email }) });
}

export async function resendVerification(email: string): Promise<void> {
  await call(`/auth/v1/resend?redirect_to=${encodeURIComponent(backTo('/account'))}`, {
    method: 'POST', auth: false, body: JSON.stringify({ type: 'signup', email }),
  });
}

export async function setPassword(password: string): Promise<void> {
  const u = await call('/auth/v1/user', { method: 'PUT', body: JSON.stringify({ password }) });
  if (session) keep({ ...session, user: toUser(u) });
}

/** Note on the account that they've played the 2D game (lib/played.ts). */
export async function markPlayed(): Promise<void> {
  const u = await call('/auth/v1/user', { method: 'PUT', body: JSON.stringify({ data: { played: true } }) });
  if (session && u?.id === session.user.id) keep({ ...session, user: toUser(u) });
}

/** The signed-in session's token, refreshed if it's nearly out, for the site's own server functions (api/). */
export async function bearer(): Promise<string | null> {
  if (!session) return null;
  await fresh();
  return session?.access_token ?? null;
}

/** Call one of the database's functions (supabase/migrations). Signed in or not, as the session stands. */
export async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  return call(`/rest/v1/rpc/${fn}`, { method: 'POST', body: JSON.stringify(args) }) as Promise<T>;
}

/** Read rows the caller is allowed to see, e.g. select('profiles', 'select=username&id=eq.…'). */
export async function select<T>(table: string, query: string): Promise<T[]> {
  return call(`/rest/v1/${table}?${query}`, { method: 'GET' }) as Promise<T[]>;
}

/** Plain-English messages for what Supabase Auth and the database functions say. */
export function explain(e: unknown): string {
  if (!(e instanceof AuthError)) return 'Something went wrong. Try again.';
  const m = e.message.toLowerCase();
  const c = e.code.toLowerCase();
  if (c === 'invalid_credentials' || m.includes('invalid login credentials')) return 'That email and password don\u2019t match an account.';
  if (c === 'email_not_confirmed' || m.includes('email not confirmed')) return 'Verify your email first: follow the link we sent you.';
  if (c === 'user_already_exists' || m.includes('already registered')) return 'There\u2019s already an account with that email. Log in instead.';
  if (c === 'weak_password' || m.includes('password should')) return 'Choose a stronger password: at least 8 characters, mixing letters and numbers.';
  if (c === 'over_email_send_rate_limit' || c === 'over_request_rate_limit' || c === '429' || m.includes('rate limit')) return 'Too many tries. Wait a few minutes and try again.';
  if (c === 'same_password') return 'That\u2019s your current password. Choose a new one.';
  if (m.includes('database error saving new user')) return 'That username can\u2019t be used. Pick another.';
  return e.message;
}
