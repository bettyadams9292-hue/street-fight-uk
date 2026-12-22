/**
 * The public website at the three sizes we design for: a laptop (1366×860, mouse), a phone held sideways
 * (844×390, touch) and a phone upright (390×700, touch). site.spec.ts visits every public page and checks the
 * layout, the text, the forms and the console; accounts and the forum run against a stand-in for Supabase
 * (fakeSupabase.ts), so nothing here touches the real project.
 *
 *   npm --prefix website run build && npx playwright test -c tools/site/playwright.config.ts
 *
 * SITE_BASE_URL points it at a server you already have running; PW_CHROME at a Chrome to use instead of
 * Playwright's own Chromium.
 */
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

const root = fileURLToPath(new URL('../..', import.meta.url));
const port = Number(process.env.SITE_PORT || 4175);
const base = process.env.SITE_BASE_URL || `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: '.',
  outputDir: './out',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: 0,
  timeout: 120_000,
  reporter: [['list'], ['html', { outputFolder: './report', open: 'never' }]],
  use: {
    baseURL: base,
    colorScheme: 'dark',
    browserName: 'chromium',
    launchOptions: process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {},
  },
  webServer: process.env.SITE_BASE_URL
    ? undefined
    : {
        command: `node website/scripts/serve.mjs`,
        env: { PORT: String(port) },
        cwd: root,
        url: base,
        reuseExistingServer: true,
        timeout: 60_000,
      },
});
