/**
 * The visitor counter behind the control centre's Traffic page (docs/PLATFORM.md, Traffic). Tells the database which
 * page is open, and that it still is every 45 seconds while it's showing. No cookie and nothing stored on the device:
 * the visit's id is a random number that goes when the page closes. Nobody's account, address or browser is recorded,
 * and anyone whose browser asks not to be tracked isn't counted.
 *
 * Only the live addresses count (TRAFFIC_HOSTS), not previews or a copy running at home. The game does the same for
 * /play in src/platform/traffic.ts.
 */
import { TRAFFIC_HOSTS } from '../config.js';
import { AuthError, ready, rpc } from './auth.js';
import { onNavigate } from './router.js';

const BEAT = 45_000;
/** Back after this long away: a new visit. */
const AWAY = 30 * 60_000;

function device(): 'phone' | 'tablet' | 'computer' {
  if (!matchMedia('(pointer: coarse)').matches) return 'computer';
  return Math.min(screen.width, screen.height) < 600 ? 'phone' : 'tablet';
}

/** The site that linked here, by name only (never the full address). */
function cameFrom(): { source: string | null; same: boolean } {
  try {
    const host = new URL(document.referrer).hostname.replace(/^www\./, '');
    return host === location.hostname.replace(/^www\./, '') ? { source: null, same: true } : { source: host, same: false };
  } catch {
    return { source: null, same: false };
  }
}

export function countTraffic(): void {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (!TRAFFIC_HOSTS.includes(location.hostname) || nav.webdriver || nav.doNotTrack === '1' || nav.globalPrivacyControl) return;

  const from = cameFrom();
  const how = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type;
  let source = from.source;
  let continued = from.same || how === 'reload' || how === 'back_forward';
  let visit = crypto.randomUUID();
  let path: string | null = null;
  let last = Date.now();
  let settle = 0;
  let off = false;

  const ping = async (view: boolean) => {
    if (off || !path) return;
    if (Date.now() - last > AWAY) { visit = crypto.randomUUID(); source = null; continued = false; view = true; }
    last = Date.now();
    const args = { p_visit: visit, p_path: path, p_view: view, p_device: device(), p_source: source, p_continued: continued };
    try {
      await ready;
      await rpc('traffic_ping', args);
    } catch (e) {
      // Refused, or the database hasn't got the counter yet: stop asking. A dropped connection tries again next time.
      if (!(e instanceof AuthError && e.code === 'network')) off = true;
    }
  };

  onNavigate((at, section) => {
    clearTimeout(settle);
    path = null;
    if (section === 'admin') return;
    // A moment's wait, so an old address that sends you on counts once, as the page you end up on.
    settle = window.setTimeout(() => {
      path = section ? at.replace(/(.)\/+$/, '$1') : '/not-found';
      void ping(true);
    }, 400);
  });
  setInterval(() => { if (!document.hidden) void ping(false); }, BEAT);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void ping(false); });
}
