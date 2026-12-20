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
