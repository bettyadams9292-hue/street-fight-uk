import { siteToken, SITE_SESSION_KEY } from './account';
import { SUPABASE_KEY, SUPABASE_URL } from './traffic';

let playedSent = false;
/**
 * Notes on the account that they've played, the first time the game saves, so the website can say "Back to Brack?" to
 * somebody who's been and something else to somebody who hasn't, on any device (website/src/lib/played.ts). Only for
 * the site's words: nothing is allowed or refused by it. Once a session, never throws, never holds the game up.
 */
export function markPlayed(): void {
  if (playedSent) return;
  playedSent = true;
  const store = globalThis.localStorage ?? null;
  const token = siteToken(store);
  if (!token || alreadyPlayed(store)) return;
  void fetch(`${SUPABASE_URL}/auth/v1/user`, {
    method: 'PUT',
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ data: { played: true } }),
  }).catch(() => {});
}

/** The site's login already says so (its copy is kept up by the website). */
export function alreadyPlayed(storage: Pick<Storage, 'getItem'> | null): boolean {
  try {
    return JSON.parse(storage?.getItem(SITE_SESSION_KEY) ?? 'null')?.user?.played === true;
  } catch {
    return false;
  }
}
