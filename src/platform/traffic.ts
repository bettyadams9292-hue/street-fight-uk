/**
 * Counts the game being played for the control centre's Traffic page (docs/PLATFORM.md, Traffic): one call when the
 * game opens on the live site and one every 45 seconds while it's showing. The website's counter is
 * website/src/lib/traffic.ts; the same rules hold here: nothing stored on the device, nobody identified, browsers that
 * ask not to be tracked left out. It never throws and never holds the game up.
 */
import { siteToken } from './account';

/** Public by design, and the same as website/src/config.ts (tests/gameAccount.test.ts checks they match). */
export const SUPABASE_URL = 'https://cqctznprjssxkdtbhews.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_Bg7NvAs2VmQa3Fom4EFjCg_gqj-v2RZ';
export const TRAFFIC_HOSTS = ['hardgraftuk.co.uk', 'www.hardgraftuk.co.uk', 'street-fight-uk.vercel.app'];

const BEAT = 45_000;

export function countPlay(): void {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (!TRAFFIC_HOSTS.includes(location.hostname) || nav.webdriver || nav.doNotTrack === '1' || nav.globalPrivacyControl) return;
  const visit = crypto.randomUUID();
  const coarse = matchMedia('(pointer: coarse)').matches;
  const device = !coarse ? 'computer' : Math.min(screen.width, screen.height) < 600 ? 'phone' : 'tablet';
  const how = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type;
  let off = false;
  const ping = async (view: boolean) => {
    if (off || document.hidden) return;
    const token = siteToken(globalThis.localStorage ?? null);
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/traffic_ping`, {
        method: 'POST',
        headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ p_visit: visit, p_path: '/play', p_view: view, p_device: device, p_source: null, p_continued: how === 'reload' }),
      });
      if (!res.ok) off = true;
    } catch {
      /* offline: the next beat tries again */
    }
  };
  void ping(true);
  setInterval(() => void ping(false), BEAT);
  document.addEventListener('visibilitychange', () => void ping(false));
}
