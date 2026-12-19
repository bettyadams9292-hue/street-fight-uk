/**
 * Site-wide settings. Nothing here is secret: this file ships to the browser.
 *
 * Launch state: while `LAUNCHED` is false the PLAY NOW button says COMING SOON and goes nowhere. It never links
 * to the work-in-progress browser build. When the game launches, set `LAUNCHED` and `PLAY_URL` together.
 */
export const LAUNCHED = false;
export const PLAY_URL: string | null = null;

/** Hard Graft Online has no servers yet. Flip only when they're live. */
export const ONLINE_LIVE = false;

/**
 * Where the songs stream from. The game's own deployment already serves every song at /audio/…, so the site
 * streams from there rather than uploading the files twice. Playing through an <audio> element needs no CORS.
 * On localhost the dev server (scripts/serve.mjs) serves them from the repo, so the base is empty.
 * When the music moves to its own storage (docs/WEBSITE.md, Music), change this one line.
 */
const MEDIA_HOST = 'https://street-fight-uk.vercel.app';

export function audioUrl(path: string): string {
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  return (local ? '' : MEDIA_HOST) + path;
}

export const SITE_NAME = 'Hard Graft';
export const STUDIO = 'Cali Labs';
export const CREATOR = 'Leeko';
