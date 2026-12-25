/**
 * What the site remembers so it can ask people to make an account, a different way each time: whether this browser has
 * ever had one, when the pop-up was last shown, and the username someone picked on the way to Sign up. All of it
 * stays in this browser (localStorage); nothing is sent anywhere.
 */
import { PLAY_URL } from '../config.js';
import { currentUser } from './auth.js';
import { load, save } from './store.js';

const MEMBER = 'member';
const ASKED = 'joinAsked';
/** Not a member yet? The pop-up is back this long after it was last shown, on this visit or the next (Leeko, 25 Dec 2026). */
export const ASK_AGAIN = 30 * 60_000;

/** This browser has signed up or logged in before: send them to Log in, and never show them the pop-up. */
export const markMember = (): void => save(MEMBER, true);
export const wasMember = (): boolean => !!currentUser() || load<boolean>(MEMBER, false);

interface Asked { n: number; at: number }
const asked = () => load<Asked>(ASKED, { n: 0, at: 0 });
export function mayAsk(): boolean {
  // A clock put back would otherwise keep it away for good.
  return !wasMember() && Math.abs(Date.now() - asked().at) >= ASK_AGAIN;
}
/** How many times this browser has been asked: which of the pop-up's messages is next. */
export const timesAsked = (): number => asked().n;
export const markAsked = (): void => save(ASKED, { n: asked().n + 1, at: Date.now() });

/** A path on this site to go on to after signing up or logging in, or the fallback. Never another site. */
export function safeNext(fallback: string): string {
  const next = new URLSearchParams(location.search).get('next');
  return next && /^\/(?![/\\])/.test(next) ? next : fallback;
}
const withNext = (path: string, next?: string | null) => (next ? `${path}?next=${encodeURIComponent(next)}` : path);
export const signUpHref = (next?: string | null): string => withNext('/signup', next);
export const logInHref = (next?: string | null): string => withNext('/login', next);

/**
 * Where Play goes. The game needs an account (the gate in middleware.js), and the gate can only send people to Log
 * in, so somebody who's never had an account goes to Sign up from here instead.
 */
export function playHref(): string | null {
  if (!PLAY_URL || currentUser()) return PLAY_URL;
  return wasMember() ? logInHref(PLAY_URL) : signUpHref(PLAY_URL);
}

/** The username picked in the pop-up, handed to the Sign up form (this page load only). */
let picked = '';
export const pickName = (name: string): void => void (picked = name);
export const pickedName = (): string => picked;
