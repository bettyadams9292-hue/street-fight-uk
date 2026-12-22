/**
 * Whether the person logged in is an admin, asked of the database once per log-in and kept until they log out or
 * someone else logs in. Only decides whether to show the way into the control centre: the page and every admin
 * function check again for themselves.
 */
import { authChanged, currentUser, ready, rpc } from './auth.js';

let asked: Promise<boolean> | null = null;
authChanged.on(() => (asked = null));

export function amAdmin(): Promise<boolean> {
  // A failed check (offline, a blip) answers no for now but isn't kept, so the next page asks again.
  asked ??= ready.then(() => (currentUser() ? rpc<boolean>('is_admin').then((yes) => yes === true).catch(() => { asked = null; return false; }) : false));
  return asked;
}
