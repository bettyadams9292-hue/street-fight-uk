/**
 * Every public page of the website, at a laptop, a phone held sideways and a phone upright (playwright.config.ts).
 *
 * On each page: nothing wider than the screen (no sideways scroll, nothing sticking out that isn't inside its own
 * scrolling row), no text spilling out of its box, exactly one h1, every form field labelled, every picture with
 * alt text, nothing the site asked for failing to load or blocked by the Content-Security-Policy, and nothing in
 * the console; on the two touch screens every
 * control at least 44 px each way. Then a few things a customer does: the menu at phone size, the sign-up form's
 * errors, and a wrong link landing somewhere useful.
 */
import { expect, test, type Page } from '@playwright/test';
import { fakeBackend, THREAD } from './fakeSupabase';

interface Size { name: string; width: number; height: number; touch: boolean }
const SIZES: Size[] = [
  { name: 'laptop', width: 1366, height: 860, touch: false },
  { name: 'phone sideways', width: 844, height: 390, touch: true },
  { name: 'phone upright', width: 390, height: 700, touch: true },
];

/** Every route in website/src/main.ts a visitor can reach (the admin pages have their own checks). */
const PAGES: { path: string; signedIn?: boolean }[] = [
  { path: '/' }, { path: '/game' }, { path: '/online' }, { path: '/town' }, { path: '/phone' },
  { path: '/wiki' }, { path: '/wiki/controls' },
  { path: '/music' }, { path: '/music/search' }, { path: '/music/library' }, { path: '/music/artist/leeko' }, { path: '/music/playlist/the-game' },
  { path: '/cartoons' },
  { path: '/community' }, { path: '/community/c/gameplay' }, { path: `/community/t/${THREAD}`, signedIn: true },
  { path: '/news' }, { path: '/news/hard-graft-is-going-3d' }, { path: '/news/hard-graft-is-going-3d', signedIn: true }, { path: '/store' }, { path: '/store/thanks' },
  { path: '/signup' }, { path: '/login' }, { path: '/forgot' }, { path: '/reset' },
  { path: '/account', signedIn: true }, { path: '/activate', signedIn: true },
  { path: '/no-such-page' },
];

interface Report { scrollWidth: number; wide: string[]; spill: string[]; unlabelled: string[]; noAlt: string[]; small: string[]; h1: number }

/** Measures the page in the browser. Kept in one function so it's sent across whole. */
function measure(touch: boolean): Report {
  const name = (e: Element) => e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + ` "${(e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24)}"`;
  const shown = (e: Element) => {
    const s = getComputedStyle(e); const b = e.getBoundingClientRect();
    return s.visibility !== 'hidden' && s.display !== 'none' && b.width > 0 && b.height > 0 && !e.closest('[hidden], [inert], .sr, svg');
  };
  // Something past the right edge is fine only when an ancestor clips it inside the screen (a scrolling row, a bleed).
  const clipped = (e: Element) => {
    for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
      if (getComputedStyle(a).overflowX !== 'visible' && a.getBoundingClientRect().right <= innerWidth + 1) return true;
    }
    return false;
  };
  const r: Report = { scrollWidth: document.documentElement.scrollWidth, wide: [], spill: [], unlabelled: [], noAlt: [], small: [], h1: document.querySelectorAll('h1').length };
  for (const e of document.querySelectorAll('#app *')) {
    if (!shown(e)) continue;
    const s = getComputedStyle(e); const b = e.getBoundingClientRect();
    if (b.right > innerWidth + 1 && s.position !== 'fixed' && !clipped(e)) r.wide.push(name(e));
    // A box holding only text whose text is wider or taller than the box, cut off or spilling, unless it's meant to
    // end in an ellipsis or be clamped to a few lines.
    const textOnly = e.children.length === 0 && (e.textContent ?? '').trim() !== '' && s.display !== 'inline';
    const meant = s.textOverflow === 'ellipsis' || s.webkitLineClamp !== 'none';
    if (textOnly && !meant && e.clientWidth > 0 && (e.scrollWidth > e.clientWidth + 2 || (s.overflowY !== 'visible' && e.scrollHeight > e.clientHeight + 3))) r.spill.push(name(e));
  }
  for (const e of document.querySelectorAll('input, select, textarea')) {
    if ((e as HTMLInputElement).type === 'hidden' || !shown(e)) continue;
    const el = e as HTMLInputElement;
    if (!(el.labels?.length || el.getAttribute('aria-label') || el.getAttribute('aria-labelledby'))) r.unlabelled.push(name(e) + ` [${el.name || el.type}]`);
  }
  for (const img of document.querySelectorAll('img')) if (!img.hasAttribute('alt')) r.noAlt.push(img.src.split('/').pop() ?? '');
  if (touch) {
    for (const e of document.querySelectorAll('a[href], button, input:not([type=hidden]), select, summary, [role=button], [role=tab]')) {
      if (!shown(e) || e.closest('.skip')) continue;
      // Links inside a sentence are exempt (WCAG 2.5.8), as are the programme guide's cells, whose width is their
      // running time on the clock.
      if (getComputedStyle(e).display === 'inline' || e.matches('.g-prog')) continue;
      const b = e.getBoundingClientRect();
      // The artist link inside a song row is a second way in (the row itself plays, and the artist is one tap away
      // on the song's page), so it's held to WCAG's 24 px minimum rather than a whole fingertip.
      const min = e.matches('.track-sub a') ? 24 : 43.5;
      if (b.width < min || b.height < min) r.small.push(`${name(e)} ${Math.round(b.width)}×${Math.round(b.height)}`);
    }
  }
  return r;
}

async function open(page: Page, path: string, signedIn = false): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
  page.on('response', (r) => r.status() >= 400 && !r.url().includes('/api/') && errors.push(`${r.status()} ${r.url()}`));
  await fakeBackend(page, { signedIn });
  // The local server sends the deployment's Content-Security-Policy (website/scripts/serve.mjs reads vercel.json):
  // anything it blocks is a failure here, as it would be live.
  await page.exposeFunction('__cspBlocked', (what: string) => errors.push(`blocked by the CSP: ${what}`));
  await page.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) =>
    (window as unknown as { __cspBlocked: (s: string) => void }).__cspBlocked(`${e.violatedDirective} ${e.blockedURI}`)));
  await page.goto(path, { waitUntil: 'load' });
  // Not 'networkidle': the trailer streams for as long as it plays. The page is drawn once the view has content
  // and the fonts are in; a short wait lets the forum's and account's answers land.
  await page.waitForFunction(() => (document.getElementById('view')?.children.length ?? 0) > 0);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.waitForTimeout(700);
  return errors;
}

for (const size of SIZES) {
  test.describe(size.name, () => {
    test.use({ viewport: { width: size.width, height: size.height }, hasTouch: size.touch, isMobile: false });
    for (const { path, signedIn } of PAGES) {
      test(`${path}${signedIn ? " (signed in)" : ""}`, async ({ page }) => {
        const errors = await open(page, path, signedIn);
        const r = await page.evaluate(measure, size.touch);
        expect.soft(r.scrollWidth, 'no sideways scroll').toBeLessThanOrEqual(size.width);
        expect.soft(r.wide, 'nothing sticks out past the screen').toEqual([]);
        expect.soft(r.spill, 'no text spills out of its box').toEqual([]);
        expect.soft(r.h1, 'one h1').toBe(1);
        expect.soft(r.unlabelled, 'every field labelled').toEqual([]);
        expect.soft(r.noAlt, 'every picture has alt text').toEqual([]);
        expect.soft(r.small, 'tap targets at least 44 px').toEqual([]);
        expect.soft(errors, 'nothing failed and nothing in the console').toEqual([]);
      });
    }
  });
}

test.describe('customer paths', () => {
  test('a member posts a suggestion under the 3D article and sees it listed', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await open(page, '/news/hard-graft-is-going-3d', true);
    const box = page.locator('#suggest');
    await box.getByLabel('Your idea in a few words').fill('Let us go inside every house');
    await box.getByLabel('More detail (optional)').fill('Even the ones on Tanner Road.');
    await box.getByRole('button', { name: 'Post suggestion' }).click();
    await expect(box.getByRole('link', { name: /Let us go inside every house/ })).toBeVisible();
    await expect(box.getByLabel('Your idea in a few words')).toHaveValue('');
  });

  test('a visitor is asked to log in before suggesting, and the strip at the top goes to the free game', async ({ page }) => {
    await open(page, '/news/hard-graft-is-going-3d');
    await expect(page.locator('#suggest').getByRole('button', { name: 'Log in' })).toBeVisible();
    await expect(page.locator('a.announce')).toHaveAttribute('href', '/play');
  });

  test('the phone menu opens, lists every page and closes', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await open(page, '/');
    const burger = page.getByRole('button', { name: 'Open the menu' });
    await burger.click();
    const menu = page.getByRole('dialog', { name: 'Menu' });
    await expect(menu).toBeVisible();
    for (const label of ['Home', 'The Game', 'The Town', 'GraftWiki', 'Spliffify', 'Community', 'Store']) {
      await expect(menu.getByRole('link', { name: new RegExp(`^${label}`) })).toBeVisible();
    }
    await expect(menu.getByRole('link', { name: 'Sign up' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(burger).toBeFocused();
  });

  test('the full bar shows from 1160 px and the menu button below it', async ({ page }) => {
    await page.setViewportSize({ width: 1160, height: 800 });
    await open(page, '/game');
    await expect(page.locator('.nav-links')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Open the menu' })).toBeHidden();
    await page.setViewportSize({ width: 1159, height: 800 });
    await expect(page.locator('.nav-links')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Open the menu' })).toBeVisible();
  });

  test('sign-up says what is wrong, in plain words, next to the field', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await open(page, '/signup');
    await page.getByLabel('Username').fill('a');
    await page.getByLabel('Email', { exact: true }).fill('player@example.com');
    await page.getByLabel('Email again').fill('other@example.com');
    await page.getByRole('button', { name: 'Create my account' }).click();
    const shown = page.locator('.field .err:not(:empty)');
    await expect(shown.first()).toBeVisible();
    // Each message is tied to its box for screen readers.
    const described = await page.locator('input[aria-describedby]').evaluateAll((els) => els.map((e) => document.getElementById(e.getAttribute('aria-describedby')!.split(' ').pop()!)?.textContent ?? ''));
    expect(described.some((t) => t.length > 0)).toBe(true);
  });

  test('a wrong link offers the main pages', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await open(page, '/this-was-never-a-page');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/wrong turn/i);
    await expect(page.getByRole('link', { name: /Go to the homepage/i })).toBeVisible();
    await expect(page.locator('.nf-list a')).toHaveCount(8);
  });
});
