/**
 * Site-wide settings. Nothing here is secret: this file ships to the browser.
 *
 * PLAY NOW opens the game at PLAY_URL (Leeko, 19 Dec 2026). Set `LAUNCHED` to false to show COMING SOON instead.
 */
export const LAUNCHED = true;
/** The game, served by the same deployment (website/scripts/merge-into-game.mjs). */
export const PLAY_URL: string | null = '/play';

/** Hard Graft Online has no servers yet. Flip only when they're live. */
export const ONLINE_LIVE = false;

/**
 * The full game's dates (Leeko, 25 Dec 2026): early access opens on Friday 15 October 2027, midday on British clocks
 * (still summer time that day, so 11:00 UTC); the full release is early 2028. pages/countdown.ts counts down to `at`.
 * Change them here if they move. Flip `live` only when people can really get in: the clock reaching nought doesn't.
 * The licence sold in the Store covers both, with a key for one of these shops.
 */
export const EARLY_ACCESS = { at: Date.parse('2027-10-15T11:00:00Z'), day: 'Friday 15 October 2027', short: '15 October 2027', live: false };
export const RELEASE = 'early 2028';
export const PLATFORMS = [{ name: 'Steam', words: 'Steam' }, { name: 'Microsoft Store', words: 'the Microsoft Store' }, { name: 'Xbox', words: 'Xbox' }];
/**
 * Every platform the full game's coming to (Leeko, 25 Dec 2026). PlayStation gets the full release, not early access, and
 * our licence keys don't cover it. `icon` is one of ours (lib/dom.ts); `logo` is for a shop's own artwork once we've
 * permission to use it.
 */
export const FULL_PLATFORMS: { name: string; icon: string; early: boolean; logo?: string }[] = [
  { name: 'Steam', icon: 'monitor', early: true },
  { name: 'Microsoft Store', icon: 'laptop', early: true },
  { name: 'Xbox', icon: 'pad', early: true },
  { name: 'PlayStation', icon: 'padTwin', early: false },
];

/**
 * Where the songs stream from. The site and the game are one deployment, and the game already serves every song
 * at /audio/…, so the base is empty (same origin). Locally scripts/serve.mjs serves them from the repo.
 * When the music moves to its own storage (docs/WEBSITE.md, Music), change this one line.
 */
const MEDIA_HOST = '';

export function audioUrl(path: string): string {
  return MEDIA_HOST + path;
}

export const SITE_NAME = 'Hard Graft';
export const STUDIO = 'Cali Labs';
export const CREATOR = 'Cali Labs';

/**
 * The Hard Graft accounts backend (Supabase; docs/PLATFORM.md). Both values are public by design: the publishable
 * key only lets the browser do what the database's Row Level Security and functions allow. The secret service key
 * never goes in this file or anywhere in the site.
 */
export const SUPABASE_URL = 'https://cqctznprjssxkdtbhews.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_Bg7NvAs2VmQa3Fom4EFjCg_gqj-v2RZ';

/**
 * The forum on real accounts (stage 5, docs/PLATFORM.md, Forum). Off, the Community falls back to the in-browser
 * preview, where posts never leave the device.
 */
export const FORUM_LIVE = true;

/** The live addresses, where visits are counted (lib/traffic.ts). Previews and local copies aren't. */
export const TRAFFIC_HOSTS = ['hardgraftuk.co.uk', 'www.hardgraftuk.co.uk', 'street-fight-uk.vercel.app'];
