/**
 * Has this person played the 2D game? Two ways to know, so it's right on a new phone as well as at the desk they played at:
 *   - on their account: `played` in the account's own details, set by the game the first time it saves
 *     (src/platform/played.ts), or here for somebody who played before that existed;
 *   - in this browser: the game keeps its saves under the site's address, so a save here means a game was started here.
 * It only picks the words people are shown. Nothing is allowed or refused by it.
 */
import { currentUser, markPlayed } from './auth.js';

/** The three save slots, and the older saves the game still brings forward (src/save/SaveStore.ts). */
export const SAVE_KEYS = ['sfuk.save.v3', 'sfuk.save.v3.s2', 'sfuk.save.v3.s3', 'sfuk.save.v2'];

export function savedHere(): boolean {
  try {
    return SAVE_KEYS.some((k) => !!localStorage.getItem(k));
  } catch {
    return false;
  }
}

export const hasPlayed = (): boolean => !!currentUser()?.played || savedHere();

/** Somebody who'd already played when this was added: put it on their account, once. */
let tried = false;
export function rememberPlayed(): void {
  const me = currentUser();
  if (tried || !me || me.played || !savedHere()) return;
  tried = true;
  void markPlayed().catch(() => {});
}
