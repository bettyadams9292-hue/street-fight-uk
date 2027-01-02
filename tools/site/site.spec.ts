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
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { fakeBackend, THREAD, type Backend } from './fakeSupabase';

interface Size { name: string; width: number; height: number; touch: boolean }
const SIZES: Size[] = [
  { name: 'laptop', width: 1366, height: 860, touch: false },
  { name: 'phone sideways', width: 844, height: 390, touch: true },
  { name: 'phone upright', width: 390, height: 700, touch: true },
];

/** Every route in website/src/main.ts a visitor can reach (the admin pages have their own checks). */
const PAGES: { path: string; signedIn?: boolean }[] = [
  { path: '/' }, { path: '/game' }, { path: '/original' }, { path: '/online' }, { path: '/town' }, { path: '/phone' },
  { path: '/wiki' }, { path: '/wiki/controls' },
  { path: '/music' }, { path: '/music/search' }, { path: '/music/library' }, { path: '/music/artist/leeko' }, { path: '/music/playlist/the-game' },
  { path: '/cartoons' },
  { path: '/community' }, { path: '/community/c/gameplay' }, { path: `/community/t/${THREAD}`, signedIn: true },
  { path: '/news' }, { path: '/news/a-walk-round-the-3d-town' }, { path: '/news/hard-graft-is-going-3d' }, { path: '/news/hard-graft-is-going-3d', signedIn: true }, { path: '/store' }, { path: '/store/thanks' },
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
    // end in an ellipsis or be clamped to a few lines, or is clipped to nothing (words kept for screen readers only).
    const textOnly = e.children.length === 0 && (e.textContent ?? '').trim() !== '' && s.display !== 'inline';
    const meant = s.textOverflow === 'ellipsis' || s.webkitLineClamp !== 'none' || (s.position === 'absolute' && s.clip === 'rect(0px, 0px, 0px, 0px)');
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

async function open(page: Page, path: string, signedIn = false, admin = false): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
  page.on('response', (r) => r.status() >= 400 && !r.url().includes('/api/') && errors.push(`${r.status()} ${r.url()}`));
  await fakeBackend(page, { signedIn, admin });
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

    test('the control centre\u2019s Traffic page fits, and its ranges and chart work', async ({ page }) => {
      const errors = await open(page, '/admin/traffic', true, true);
      await expect(page.getByText('8 on now')).toBeVisible();
      await expect(page.getByText('5 on the website, 3 playing the game. 4 logged in.')).toBeVisible();
      const fits = async (what: string) => {
        const r = await page.evaluate(measure, size.touch);
        expect.soft(r.scrollWidth, `${what}: no sideways scroll`).toBeLessThanOrEqual(size.width);
        expect.soft(r.wide, `${what}: nothing sticks out`).toEqual([]);
        expect.soft(r.spill, `${what}: no text spills`).toEqual([]);
        // The filter pills and the breadcrumb are the control centre's own, the same on every page of it.
        expect.soft(r.small.filter((s) => !/cc-pillbtn|"Control centre"/.test(s)), `${what}: tap targets`).toEqual([]);
      };
      for (const [label, columns] of [['Last 24 hours', 24], ['Last 7 days', 7], ['Last 30 days', 30]] as const) {
        await page.getByRole('radio', { name: label }).click();
        await expect(page.locator('.cc-tr-col')).toHaveCount(columns);
        await fits(label);
        if (process.env.SITE_SHOTS) await page.screenshot({ path: `${process.env.SITE_SHOTS}/${size.name}-${columns}.png`, fullPage: true });
      }
      await page.locator('.cc-tr-col').last().dispatchEvent('pointerdown');
      await expect(page.locator('.cc-tr-tip')).toContainText('visits');
      await fits('with a column picked');
      await page.getByText('See the numbers').click();
      await expect(page.locator('.cc-tr-table tbody tr')).toHaveCount(30);
      await fits('with the table open');
      await page.goto('/admin');
      await expect(page.locator('.cc-tile', { hasText: 'Traffic' })).toContainText('8');
      await fits('the deck');
      if (process.env.SITE_SHOTS) await page.screenshot({ path: `${process.env.SITE_SHOTS}/${size.name}-deck.png` });
      expect.soft(errors, 'nothing failed and nothing in the console').toEqual([]);
    });
  });
}

for (const size of SIZES) test(`the control centre gives a Store pack, free (${size.name})`, async ({ page }) => {
  await page.setViewportSize({ width: size.width, height: size.height });
  const sent: { fn: string; args: Record<string, unknown> }[] = [];
  const id = '99999999-9999-4999-8999-999999999999';
  await open(page, '/admin', true, true);
  await page.route(/\/rest\/v1\/rpc\/admin_(user_detail|adjust_wallet|issue_licence)/, (route) => {
    const fn = new URL(route.request().url()).pathname.split('/').pop()!;
    if (fn !== 'admin_user_detail') sent.push({ fn, args: route.request().postDataJSON() });
    const body = fn === 'admin_user_detail'
      ? { profile: { id, username: 'BevO', status: 'active', status_reason: null, created_at: '2026-12-02T10:00:00Z', last_login_at: null }, email: 'bev@example.com', email_verified: true, roles: [], wallet: { cash: 1000, lives: 2 }, licence: null, transactions: [], orders: [], promos: [], audit: [] }
      : { ok: true };
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
  });
  await page.goto(`/admin/players/${id}`);
  const sheet = page.locator('dialog.cc-sheet');
  const give = sheet.locator('button[type="submit"]');
  await page.getByRole('button', { name: /Give a pack/ }).click();
  await expect(sheet.locator('.cc-pack')).toHaveCount(10);
  await expect(give).toBeDisabled();
  await sheet.locator('.cc-pack', { hasText: 'High Street money' }).click();
  await expect(sheet.locator('.cc-preview')).toContainText('\u00a3116,000');
  await expect(give, 'a reason is needed').toBeDisabled();
  await sheet.getByRole('button', { name: 'Competition prize' }).click();
  expect(await sheet.evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(1);
  if (process.env.SITE_SHOTS) await page.screenshot({ path: `${process.env.SITE_SHOTS}/pack-${size.name}.png` });
  await give.click();
  await expect(sheet).toHaveCount(0);
  expect(sent[0].fn).toBe('admin_adjust_wallet');
  expect(sent[0].args).toMatchObject({ p_user: id, p_currency: 'cash', p_amount: 115_000, reason: 'High Street money pack: Competition prize' });
  await page.getByRole('button', { name: /Give a pack/ }).click();
  await sheet.locator('.cc-pack', { hasText: 'The game' }).click();
  await sheet.getByRole('button', { name: 'Giveaway' }).click();
  await give.click();
  await expect(sheet).toHaveCount(0);
  expect(sent[1]).toMatchObject({ fn: 'admin_issue_licence', args: { p_user: id, p_source: 'complimentary', reason: 'Giveaway' } });
});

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

  test('a visitor is asked to log in before suggesting, and the strip at the top goes to the full game', async ({ page }) => {
    await open(page, '/news/hard-graft-is-going-3d');
    await expect(page.locator('#suggest').getByRole('button', { name: 'Log in' })).toBeVisible();
    await expect(page.locator('a.announce')).toHaveAttribute('href', '/game');
  });

  test('the phone menu opens, lists every page and closes', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await open(page, '/');
    const burger = page.getByRole('button', { name: 'Open the menu' });
    await burger.click();
    const menu = page.getByRole('dialog', { name: 'Menu' });
    await expect(menu).toBeVisible();
    for (const label of ['Home', 'The Game', 'The Town', 'GraftWiki', 'The Original', 'Spliffify', 'Community', 'Store']) {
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
    await expect(page.getByRole('link', { name: /Back to the main road/i })).toBeVisible();
    await expect(page.locator('.nf-list a')).toHaveCount(8);
  });
});

test('the store: every pack has its picture, and a gift can be bought next to the game', async ({ page }) => {
  const errors = await open(page, '/store');
  await expect(page.locator('.product')).toHaveCount(11);
  for (const img of await page.locator('.bundle-art img').all()) { await img.scrollIntoViewIfNeeded(); await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(300); }
  await expect(page.locator('#gift')).toContainText('Gift it to a friend');
  // A computer shows everything at once, with no tabs.
  await expect(page.locator('.product:visible')).toHaveCount(11);
  await expect(page.locator('.store-tabs')).toBeHidden();
  expect(errors).toEqual([]);
});

for (const size of [{ width: 320, height: 640 }, { width: 390, height: 700 }, { width: 844, height: 390 }]) test(`the store on a phone is three short tabs (${size.width} wide)`, async ({ page }) => {
  await page.setViewportSize(size);
  const errors = await open(page, '/store', true);
  const parts = page.locator('.store-part');
  await expect(parts).toHaveCount(3);
  for (const [i, [tab, packs]] of ([['The game', 2], ['Cash', 5], ['Lives', 4]] as [string, number][]).entries()) {
    const button = page.locator('.store-tabs').getByRole('button', { name: tab });
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    for (let j = 0; j < 3; j++) await expect(parts.nth(j)).toBeVisible({ visible: i === j });
    await expect(page.locator('.product:visible')).toHaveCount(packs);
    const seen = await page.evaluate(() => {
      const shown = [...document.querySelectorAll<HTMLElement>('.store-part')].find((p) => p.offsetHeight)!;
      const box = (e: Element) => e.getBoundingClientRect();
      const bad: string[] = [];
      for (const card of shown.querySelectorAll('.product')) {
        const pick = card.querySelector('.product-pick'), name = card.querySelector('h3')!;
        if (pick && box(pick).width && box(pick).bottom > box(name).top && box(pick).right > box(name).left) bad.push(`tag over ${name.textContent}`);
        for (const b of card.querySelectorAll<HTMLElement>('.btn')) if (b.scrollWidth > b.clientWidth || box(b).right > box(card).right) bad.push(`button too wide on ${name.textContent}`);
      }
      return { bad, long: box(shown).bottom - box(document.querySelector('.store-tabs')!).top, wide: document.documentElement.scrollWidth > innerWidth };
    });
    expect(seen.bad).toEqual([]);
    expect(seen.wide).toBe(false);
    expect(seen.long).toBeLessThan(size.height * 1.8);
  }
  const more = page.getByRole('button', { name: 'Good to know' });
  await expect(page.locator('.terms')).toBeHidden();
  await more.click();
  await expect(page.locator('.terms')).toBeVisible();
  await expect(more).toHaveAttribute('aria-expanded', 'true');
  expect(errors).toEqual([]);
});

for (const path of ['/']) test(`the town swiper on ${path}: arrows and names move it, one place at a time`, async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  const errors = await open(page, path);
  // A first visit brings up the sign-up pop-up, which covers the page until it's closed.
  await page.evaluate(() => scrollTo(0, 900));
  await page.locator('dialog.invite').getByRole('button', { name: 'Not now' }).click({ timeout: 20_000 });
  const town = page.locator('.town-swipe').first();
  const pressed = town.locator('.town-tab[aria-pressed="true"]');
  await expect(pressed).toHaveText('Tanner Road Estate');
  await expect(town.getByRole('button', { name: 'Previous place' })).toBeDisabled();
  await town.getByRole('button', { name: 'Next place' }).click();
  await expect(pressed).toHaveText('The Back Alleys');
  await expect(town.locator('.town-panel').nth(1)).toBeInViewport({ ratio: 0.8 });
  await town.getByRole('button', { name: 'The Neon Mile' }).click();
  await expect(town.locator('.town-panel').nth(3)).toBeInViewport({ ratio: 0.8 });
  await page.waitForTimeout(700);
  await expect(pressed).toHaveText('The Neon Mile');
  await expect(town.getByRole('button', { name: 'Next place' })).toBeDisabled();
  expect(errors).toEqual([]);
});

test('the bosses are a swiper too: nine of them, by arrow or by name', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  const errors = await open(page, '/', true);
  const bosses = page.locator('.boss-sec .town-swipe');
  await expect(bosses.locator('.boss-panel')).toHaveCount(9);
  await bosses.getByRole('button', { name: 'Next boss' }).click();
  await expect(bosses.locator('.town-tab[aria-pressed="true"]')).toHaveText('Sully Kane');
  await expect(bosses.locator('.boss-panel').nth(1)).toBeInViewport({ ratio: 0.8 });
  await bosses.getByRole('button', { name: 'Micky W' }).click();
  await expect(bosses.locator('.boss-panel').nth(8)).toBeInViewport({ ratio: 0.8 });
  await expect(bosses.locator('.boss-panel').nth(8)).toContainText('Final boss');
  expect(errors).toEqual([]);
});

for (const who of ['member', 'admin'] as const) test(`the top bar never runs into the menu button (${who})`, async ({ page }) => {
  await open(page, '/', true, who === 'admin');
  if (who === 'admin') await expect(page.locator('.nav-cc')).toBeVisible();
  for (const name of ['Leeko', 'ALongUsername_20Char']) for (const width of [320, 360, 390, 430, 540, 844, 1159]) {
    await page.setViewportSize({ width, height: 700 });
    const r = await page.evaluate((n) => {
      document.querySelector('.nav-account [data-nav="account"] .nav-uname')!.textContent = n;
      const boxes = [...document.querySelectorAll('.nav .nav-logo, .nav-account > *, .nav-burger')].map((e) => e.getBoundingClientRect()).filter((b) => b.width);
      return { gaps: boxes.slice(1).map((b, i) => Math.round(b.left - boxes[i].right)), right: boxes.at(-1)!.right, spill: [...document.querySelectorAll('.nav-account .btn')].some((e) => e.scrollWidth > e.clientWidth + 1) };
    }, name);
    expect(Math.min(...r.gaps), `${name} at ${width}: ${r.gaps}`).toBeGreaterThanOrEqual(6);
    expect(r.right).toBeLessThanOrEqual(width);
    expect(r.spill, `${name} at ${width}: words inside their button`).toBe(false);
  }
});

test('the skyline slides one way as you scroll down, settles, and stays off the music and cartoons', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  const errors = await open(page, '/wiki');
  const moves = await page.evaluate(async () => {
    const row = document.querySelector('.sky-layer.town')!, xs: number[] = [];
    for (let i = 0; i < 150; i++) {
      if (i < 40) scrollTo({ top: i * 14, behavior: 'instant' });
      await new Promise(requestAnimationFrame);
      xs.push(new DOMMatrix(getComputedStyle(row).transform).m41);
    }
    return xs.slice(1).map((v, i) => v - xs[i]);
  });
  expect(moves.filter((d) => d > 0.01)).toEqual([]);
  expect(Math.min(...moves)).toBeLessThan(-0.2);
  expect(Math.abs(moves.at(-1)!)).toBeLessThan(0.05);
  for (const path of ['/music', '/cartoons']) { await page.goto(path); await expect(page.locator('.sky')).toBeHidden(); }
  expect(errors).toEqual([]);
});

test('the 3D town scroller: arrows, jumping to a group, and every picture is there', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  const errors = await open(page, '/news/a-walk-round-the-3d-town');
  const ps = page.locator('.ps');
  const pressed = ps.locator('.chip[aria-pressed="true"]');
  await expect(pressed).toHaveText('The shops');
  await ps.getByRole('button', { name: 'Next picture' }).click();
  await expect(ps.locator('.ps-slide').nth(1)).toBeInViewport({ ratio: 0.9 });
  await ps.getByRole('button', { name: 'Your house' }).click();
  await expect(pressed).toHaveText('Your house');
  await expect(ps.getByText('The living room, before')).toBeInViewport();
  const bad = await page.evaluate(async () => {
    const out: string[] = [];
    for (const n of document.querySelectorAll('.ps .chip')) { (n as HTMLElement).click(); await new Promise((r) => setTimeout(r, 150)); }
    for (const [f, c] of Object.entries({ shops: 8, windows: 8, streets: 6, estates: 6, pub: 12, rooms: 8, tanner: 8, homes: 8, yards: 10, hedges: 12, surfaces: 14 })) {
      for (let i = 1; i <= c; i++) { const u = `/img/news/3d-town/${f}-${String(i).padStart(2, '0')}.webp`; if (!(await fetch(u)).headers.get('content-type')?.startsWith('image')) out.push(u); }
    }
    return out;
  });
  expect(bad).toEqual([]);
  await expect(ps.locator('.ps-slide')).toHaveCount(100);
  expect(errors).toEqual([]);
});

test.describe('asking for an account', () => {
  for (const size of SIZES) {
    test(`the first-visit pop-up fits, checks the name and hands it to Sign up (${size.name})`, async ({ page }) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      const errors = await open(page, '/');
      const pop = page.locator('dialog.invite');
      await expect(pop, 'not in the first moments').toHaveCount(0);
      await expect(pop).toBeVisible({ timeout: 15_000 });
      const fit = await pop.evaluate((d) => ({ over: d.scrollHeight - d.clientHeight, wide: d.scrollWidth - d.clientWidth }));
      expect(fit.over, 'all of it on the screen').toBeLessThanOrEqual(1);
      expect(fit.wide).toBeLessThanOrEqual(1);
      await page.getByLabel('Pick a username').fill('a b');
      await pop.getByRole('button', { name: 'Sign up free' }).click();
      await expect(pop.locator('.err')).toHaveText(/3 to 20 letters/);
      await page.getByLabel('Pick a username').fill('TannerTez');
      await pop.getByRole('button', { name: 'Sign up free' }).click();
      await expect(page).toHaveURL(/\/signup\?next=%2Fplay$/);
      await expect(page.getByLabel('Username', { exact: true })).toHaveValue('TannerTez');
      expect(errors).toEqual([]);
    });
  }

  test('not a member: the pop-up is back every half hour and on the next visit, never with the same words twice running', async ({ page }) => {
    test.setTimeout(240_000);
    const errors = await open(page, '/news');
    const pop = page.locator('dialog.invite');
    const ago = (minutes: number) => page.evaluate((m) => {
      const a = JSON.parse(localStorage.getItem('hg.site.joinAsked')!);
      localStorage.setItem('hg.site.joinAsked', JSON.stringify({ ...a, at: Date.now() - m * 60_000 }));
    }, minutes);
    const titles: string[] = [];
    const read = async () => {
      await expect(pop).toBeVisible({ timeout: 15_000 });
      titles.push((await pop.locator('h2').textContent())!);
      for (const size of SIZES) {
        await page.setViewportSize({ width: size.width, height: size.height });
        expect(await pop.evaluate((d) => d.scrollHeight - d.clientHeight), `${titles.at(-1)} (${size.name})`).toBeLessThanOrEqual(1);
      }
      await pop.getByRole('button', { name: 'Not now' }).click();
      await expect(pop).toHaveCount(0);
    };
    await read();
    await ago(29);
    await page.waitForTimeout(2500);
    await expect(pop, 'not before the half hour').toHaveCount(0);
    // Still here half an hour on: the same page asks again.
    for (let i = 0; i < 8; i++) { await ago(31); await read(); }
    // Gone, and back a day later.
    await ago(24 * 60);
    await page.reload();
    await read();
    expect(titles[0]).toBe('First time in Brack?');
    expect(new Set(titles.slice(0, 9)).size, 'nine different messages').toBe(9);
    expect(titles[9]).toBe(titles[1]);
    expect(errors).toEqual([]);
  });

  test('closed, the pop-up leaves them be for now; anyone who has had an account never gets it', async ({ page }) => {
    await open(page, '/news');
    await expect(page.locator('dialog.invite')).toBeVisible({ timeout: 15_000 });
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog.invite')).toHaveCount(0);
    await page.reload();
    await page.waitForTimeout(9500);
    await expect(page.locator('dialog.invite')).toHaveCount(0);
    await page.evaluate(() => { localStorage.clear(); localStorage.setItem('hg.site.member', 'true'); });
    await page.reload();
    await page.waitForTimeout(9500);
    await expect(page.locator('dialog.invite')).toHaveCount(0);
    await expect(page.locator('a.announce'), 'they go to Log in').toHaveAttribute('href', '/login?next=%2Fplay');
  });

  test('every section ends on the sign-up band when logged out, and never when logged in', async ({ page, browser }) => {
    await open(page, '/');
    for (const path of ['/', '/game', '/town', '/phone', '/wiki', '/cartoons', '/community', '/news', '/store']) {
      await page.goto(path);
      await expect(page.locator('.join-band'), path).toHaveCount(1);
    }
    for (const path of ['/signup', '/login', '/music']) {
      await page.goto(path);
      await expect(page.locator('.join-band'), path).toHaveCount(0);
    }
    const member = await browser.newPage();
    await open(member, '/game', true);
    await expect(member.locator('.join-band')).toHaveCount(0);
    await expect(member.locator('a.announce')).toHaveAttribute('href', '/play');
    await member.close();
  });

  test('sent to Log in from the game with no account, you are offered one that leads back to the game', async ({ page }) => {
    await open(page, '/login?next=%2Fplay');
    await expect(page.locator('.acct-new').getByRole('link', { name: 'Sign up free' })).toHaveAttribute('href', '/signup?next=%2Fplay');
  });
});

test('visits are counted on the live address only: a page once, never the admin pages', async ({ page, baseURL }) => {
  const pings: { p_path: string; p_view: boolean; p_visit: string }[] = [];
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }));
  await fakeBackend(page, { signedIn: true, admin: true });
  page.on('request', (r) => { if (r.url().endsWith('/rpc/traffic_ping')) pings.push(r.postDataJSON()); });
  await page.goto('/news');
  await page.waitForTimeout(900);
  expect(pings, 'a local copy counts nothing').toEqual([]);

  // The same build, answering as the live address.
  await page.route('https://hardgraftuk.co.uk/**', async (route) => {
    const u = new URL(route.request().url());
    await route.fulfill({ response: await route.fetch({ url: baseURL + u.pathname + u.search }) });
  });
  const go = async (path: string) => { await page.evaluate((p) => { history.pushState(null, '', p); dispatchEvent(new PopStateEvent('popstate')); }, path); await page.waitForTimeout(900); };
  await page.goto('https://hardgraftuk.co.uk/news?secret=1');
  await page.waitForTimeout(900);
  await go('/map');
  await go('/admin');
  await go('/no-such-page');
  expect(pings.map((p) => [p.p_path, p.p_view])).toEqual([['/news', true], ['/town', true], ['/not-found', true]]);
  expect(new Set(pings.map((p) => p.p_visit)).size, 'one visit').toBe(1);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => /traffic|visit/.test(k))), 'nothing kept on the device').toEqual([]);
});

test.describe('the red strip goes by whether you have an account and whether you have played', () => {
  const words = async (page: Page) => (await page.locator('a.announce').innerText()).replace(/\s+/g, ' ').trim();
  const saved = (page: Page) => page.addInitScript(() => localStorage.setItem('sfuk.save.v3', '{"version":3}'));
  for (const [name, set, says, to] of [
    ['a stranger', {}, 'Coming to PC and console. MORE', '/game'],
    ['played before accounts, no account', { save: true }, 'Your old game’s still here. SIGN UP', '/signup?next=%2Fplay'],
    ['has an account, logged out, not played', { member: true }, 'Log in and play free. LOG IN', '/login?next=%2Fplay'],
    ['has an account, logged out, played here', { member: true, save: true }, 'Your game’s still here. LOG IN', '/login?next=%2Fplay'],
    ['logged in, not played', { in: true }, 'Not been to Brack yet? PLAY FREE', '/play'],
    ['logged in, played here', { in: true, save: true }, 'Back to Brack? PLAY FREE', '/play'],
    ['logged in on a new phone, played elsewhere', { in: true, played: true }, 'Back to Brack? PLAY FREE', '/play'],
  ] as [string, { in?: boolean; save?: boolean; member?: boolean; played?: boolean }, string, string][]) test(name, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    if (set.save) await saved(page);
    if (set.member) await page.addInitScript(() => localStorage.setItem('hg.site.member', 'true'));
    const told: unknown[] = [];
    page.on('request', (r) => r.method() === 'PUT' && r.url().endsWith('/auth/v1/user') && told.push(r.postDataJSON()));
    await fakeBackend(page, { signedIn: set.in, played: set.played });
    await page.goto('/news');
    await page.waitForTimeout(700);
    expect((await words(page)).toUpperCase()).toBe(says.toUpperCase());
    await expect(page.locator('a.announce')).toHaveAttribute('href', to);
    const short = page.locator('.announce-short');
    expect(await short.evaluate((e) => e.scrollWidth <= e.clientWidth + 1), 'not cut off at 320').toBe(true);
    // Played here before the account kept a note of it: noted once, and only for somebody logged in.
    expect(told).toEqual(set.in && set.save ? [{ data: { played: true } }] : []);
    await page.setViewportSize({ width: 1366, height: 860 });
    expect(await page.locator('.announce-long').evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
  });
});

test.describe('the message on Your account', () => {
  const ON_SALE = ['game-licence', 'cash-10k', 'cash-50k', 'lives-1', 'lives-5', 'lives-12'];
  for (const size of SIZES) for (const [name, set, heading, buys] of [
    ['not bought, not played', {}, 'Brack’s about to get bigger', ['game-licence']],
    ['not bought, played', { played: true }, 'You’ve only seen half of Brack', ['game-licence']],
    ['owns it, nothing else', { owns: true, wallet: { cash: 0, lives: 0 } }, 'Skint already?', ['cash-50k', 'lives-5']],
    ['owns it, with some put by', { owns: true, wallet: { cash: 55_000, lives: 1 } }, 'Got enough?', ['cash-50k', 'lives-5']],
  ] as [string, Backend, string, string[]][]) test(`${name} (${size.name})`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await fakeBackend(page, { signedIn: true, selling: ON_SALE, ...set });
    const asked: string[] = [];
    await page.route('**/api/checkout', (r) => { asked.push(r.request().postDataJSON().product); return r.fulfill({ status: 503, contentType: 'application/json', body: '{"message":"Closed for the test."}' }); });
    await page.goto('/account');
    const box = page.locator('.nudge');
    await expect(box.getByRole('heading', { level: 2 })).toHaveText(heading);
    const buttons = box.locator('.btn.red');
    await expect(buttons).toHaveCount(buys.length);
    for (const b of await buttons.all()) {
      await b.click();
      await expect(b).toBeEnabled();
      const r = await b.evaluate((e) => ({ fits: e.scrollWidth <= e.clientWidth + 1, tall: e.getBoundingClientRect().height }));
      expect(r.fits).toBe(true);
      expect(r.tall).toBeGreaterThanOrEqual(44);
    }
    // A phone's is a small card: a flick to get past, not half the screen.
    if (size.touch) expect((await box.boundingBox())!.height).toBeLessThan(size.height > size.width ? 215 : 190);
    expect(asked, 'straight to the checkout').toEqual(buys);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width);
    expect(errors).toEqual([]);
    if (process.env.SHOTS) { await page.evaluate(() => { document.querySelectorAll('.toasts').forEach((t) => t.remove()); scrollTo(0, 0); }); await page.waitForTimeout(500); await page.screenshot({ path: `${process.env.SHOTS}/${size.width}-${name.replace(/\W+/g, '-')}.png`, fullPage: true }); }
  });

  test('nothing to buy, nothing said', async ({ page }) => {
    await fakeBackend(page, { signedIn: true });
    await page.goto('/account');
    await expect(page.locator('.acct-grid')).toBeVisible();
    await expect(page.locator('.nudge')).toHaveCount(0);
    await expect(page.locator('.acct-grid').getByRole('link', { name: 'Get in early' })).toBeVisible();
  });
});

// ------------------------------------------------------------------------------------ the clock to early access
for (const [w, hgt] of [[320, 640], [390, 700], [844, 390], [1000, 760], [1366, 768]] as const) {
  test(`the clock shows on the homepage without scrolling, ${w}x${hgt}`, async ({ page }) => {
    await fakeBackend(page);
    await page.setViewportSize({ width: w, height: hgt });
    await page.goto('/');
    const plates = page.locator('.hero-cd .cd');
    await expect(plates).toBeVisible();
    await page.waitForTimeout(1800); // its arrival
    const box = (await plates.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(hgt);
    expect(box.x + box.width).toBeLessThanOrEqual(w);
    // The platforms' logos in the box with it, on every size.
    for (const logo of await page.locator('.hero-cd .plogo').all()) {
      const l = (await logo.boundingBox())!;
      expect(l.x).toBeGreaterThanOrEqual(0);
      expect(l.x + l.width).toBeLessThanOrEqual(w);
      expect(l.y + l.height).toBeLessThanOrEqual(hgt);
    }
    // The button beside "Sign up" too, whole.
    const login = (await page.locator('.hero-ctas .btn').last().boundingBox())!;
    expect(login.x + login.width).toBeLessThanOrEqual(w);
  });
}

test('the clock counts to midday in Britain on 15 October 2027, and never says the game is out by itself', async ({ page }) => {
  await fakeBackend(page);
  await page.clock.install({ time: new Date('2027-10-15T10:59:57Z') });
  await page.goto('/');
  const plates = page.locator('.hero-cd .cd');
  await expect(plates).toHaveAttribute('aria-label', '0 days until early access');
  await expect(plates.locator('[data-u=mins] .cd-n')).toHaveText('00');
  await page.clock.runFor(8000);
  await expect(plates).toHaveText('Any minute now');
  await expect(page.locator('.footer-cd .cd-line')).toHaveText('Any minute now');
});

test('the pages about the full game have the clock and the date', async ({ page }) => {
  await fakeBackend(page);
  for (const path of ['/game', '/online', '/store']) {
    await page.goto(path);
    await expect(page.locator('main .cd, #view .cd').first()).toBeAttached();
    await expect(page.locator('#view')).toContainText('Friday 15 October 2027');
    await expect(page.locator('#view')).not.toContainText(/no date yet|haven.t set a date/i);
  }
  await page.goto('/news');
  await expect(page.locator('.news-feature')).toContainText('Early access opens 15 October 2027');
});

test('the sign-up pop-up leaves most of a phone screen showing', async ({ page }) => {
  await fakeBackend(page);
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto('/town');
  const pop = page.locator('.invite');
  await expect(pop).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(700);
  expect((await pop.boundingBox())!.height).toBeLessThan(700 * 0.42);
});

// ---------------------------------------------------------------------------------- one game, the full one first
test('the site sells one game: the full one leads, the original has its place', async ({ page }) => {
  await fakeBackend(page);
  await page.goto('/');
  await expect(page.locator('.hero-ctas .btn')).toHaveText('See the game');
  await expect(page.locator('.hero-cd .plogo')).toHaveCount(3);
  for (const name of ['Steam', 'PlayStation', 'Xbox']) {
    const logo = page.locator('.hero-cd').getByRole('img', { name });
    await logo.scrollIntoViewIfNeeded();
    await expect.poll(() => logo.evaluate((i: HTMLImageElement) => i.naturalWidth), name).toBeGreaterThan(0);
  }
  const top = (sel: string) => page.locator(sel).evaluate((e) => e.getBoundingClientRect().top);
  expect(await top('#full')).toBeLessThan(await top('.orig'));
  for (const path of ['/', '/game', '/online', '/original', '/town', '/phone', '/wiki', '/store', '/signup', '/login?next=%2Fplay']) {
    await page.goto(path);
    await expect(page.locator('#view h1').first()).toBeVisible();
    expect(await page.locator('body').innerText(), path).not.toMatch(/Microsoft Store|2D|3D and Online|premium|free edition/i);
    // Red is the full game's, except on the original's own page.
    if (path !== '/original') await expect(page.locator('.play-btn.red'), path).toHaveCount(0);
  }
});

test('the original is one press from the menu, and still goes to the game by way of an account', async ({ page }) => {
  await fakeBackend(page);
  await page.goto('/original');
  await expect(page.locator('#view video')).toBeAttached();
  await expect(page.locator('#view .play-btn').first()).toHaveAttribute('href', '/signup?next=%2Fplay');
});

// The local server sends any address to the site; the deployment only sends the ones in vercel.json (/original was a 404 there, 25 Dec 2026).
test('every page of the site opens by its own address on the deployment', () => {
  const sources: string[] = JSON.parse(readFileSync('vercel.json', 'utf8')).rewrites.map((r: { source: string }) => r.source);
  const routes = [...readFileSync('website/src/main.ts', 'utf8').matchAll(/^\s*route\('([^']+)'/gm)].map((m) => m[1]).filter((r) => r !== '/');
  expect(routes.length).toBeGreaterThan(20);
  const covered = (r: string) => sources.some((s) => s === r || (s.endsWith('/:path*') && r.startsWith(s.slice(0, -6))));
  expect(routes.filter((r) => !covered(r)), 'missing from vercel.json rewrites').toEqual([]);
});

test('the red strip tucks away going down a phone and comes back going up; the menu fits the smallest phone', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('hg.site.joinAsked', JSON.stringify({ at: Date.now(), n: 1 })));
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page, '/game');
  await expect(page.locator('a.announce')).toBeInViewport();
  await page.mouse.wheel(0, 900);
  await expect(page.locator('header.nav')).toHaveClass(/tucked/);
  await expect(page.locator('a.announce')).toBeHidden();
  await page.mouse.wheel(0, -200);
  await expect(page.locator('a.announce')).toBeVisible();
  await page.getByRole('button', { name: 'Open the menu' }).click();
  const menu = page.getByRole('dialog', { name: 'Menu' });
  await expect(menu.getByRole('link', { name: 'Log in' })).toBeInViewport({ ratio: 1 });
  expect(await menu.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(1);
});

for (const [who, opts] of Object.entries({
  'logged out': {}, 'a member': { signedIn: true }, 'an owner': { signedIn: true, owns: true }, 'an admin': { signedIn: true, admin: true },
})) {
  test(`the phone menu fits an iPhone for ${who}, with every button's words inside it`, async ({ page }) => {
    await fakeBackend(page, opts);
    await page.addInitScript(() => localStorage.setItem('hg.site.joinAsked', JSON.stringify({ at: Date.now(), n: 1 })));
    for (const [width, height] of [[375, 667], [393, 660], [390, 700], [430, 760], [844, 390]]) {
      await page.setViewportSize({ width, height });
      await page.goto('/game');
      await page.getByRole('button', { name: 'Open the menu' }).click();
      const menu = page.getByRole('dialog', { name: 'Menu' });
      if ('admin' in opts) await expect(menu.getByRole('link', { name: 'Control centre' })).toBeVisible();
      await expect(menu).toHaveClass(/open/);
      const { over, tight } = await menu.evaluate((m) => ({
        over: m.scrollHeight - m.clientHeight,
        tight: [...m.querySelectorAll('.mmenu-acts .btn')].filter((b) => {
          const r = document.createRange(); r.selectNodeContents(b);
          const t = r.getBoundingClientRect(), box = b.getBoundingClientRect();
          return t.left < box.left + 6 || t.right > box.right - 6;
        }).map((b) => b.textContent),
      }));
      expect(tight, `${width}x${height}`).toEqual([]);
      expect(over, `${width}x${height}`).toBeLessThanOrEqual(1);
    }
  });
}

for (const path of ['/', '/game', '/news', '/store', '/phone', '/original', '/online', '/wiki', '/news/hard-graft-is-going-3d']) {
  test(`nothing on ${path} is still waiting to come into view once you've been down it`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await open(page, path);
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 300) { scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 60)))); }
    });
    await expect.poll(() => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.rv:not(.in), .rv > .shut')].filter((e) => e.offsetParent && e.offsetHeight > 1).map((e) => e.className)), { timeout: 6000 }).toEqual([]);
  });
}

test('with reduced motion the site is complete and still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, '/');
  await expect(page.locator('html')).not.toHaveClass(/\bmo\b/);
  await expect(page.locator('.rain, .lamp, .pt-near, .shut, .reel, .scrap, .rv')).toHaveCount(0);
  await expect(page.locator('.full-shots li')).toHaveCount(5);
  await page.getByText('The house is on Tanner Road').scrollIntoViewIfNeeded();
  await expect(page.getByText('The house is on Tanner Road')).toHaveCSS('opacity', '1');
  await page.locator('#town').scrollIntoViewIfNeeded();
  await page.waitForTimeout(1600); // the clock's own short arrival on the first screen
  const moving = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').map((a) => (a.effect as KeyframeEffect).target?.className));
  expect(moving).toEqual([]);
});

test('going from page to page: the old page rolls up, and the new one is the page you asked for', async ({ page }) => {
  await open(page, '/game');
  await page.locator('.nav-links').getByRole('link', { name: 'News' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'News' })).toBeVisible();
  await page.locator('.news-feature').click();
  await expect(page.getByRole('heading', { level: 1, name: /Early access opens/ })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'News' })).toBeVisible();
  await expect(page.locator('html')).not.toHaveAttribute('data-swap', /./);
  expect(await page.evaluate(() => scrollX)).toBe(0);
});

test('the reel plays, stops when told, and goes to the picture you press', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('hg.site.joinAsked', JSON.stringify({ at: Date.now(), n: 1 })));
  await open(page, '/game');
  await page.locator('.full-shots').scrollIntoViewIfNeeded();
  await expect(page.locator('.full-shots')).toHaveClass(/playing/);
  await page.getByRole('button', { name: 'Pause the pictures' }).click();
  await expect(page.locator('.full-shots')).not.toHaveClass(/playing/);
  await page.getByRole('button', { name: 'The ring' }).click();
  await expect(page.locator('.full-shots li').first().locator('span')).toHaveText('The ring');
});

// Graft Link, the team's board in the control centre: its own relay, its own key, kept on the device.
for (const size of SIZES) test.describe(`Graft Link (${size.name})`, () => {
  test.use({ viewport: { width: size.width, height: size.height }, hasTouch: size.touch, isMobile: false });
  test('key, board and a wrong key', async ({ page }) => {
    const at = new Date().toISOString();
    const unity = { open: false, broken: null, build: null };
    const board = { now: at, people: [
      { id: 'leeko', name: 'Leeko', state: 'working', task: 'Dead ends on the Coast Road', activity: 'Laying kerbs', since: at, seen: at, others: 0, unity: { open: true, broken: null, build: { state: 'built', detail: null, at } } },
      { id: 'derek', name: 'Derek', state: 'waiting', task: 'Dog pathing round parked cars', activity: 'Wants a yes before it carries on', since: at, seen: at, others: 0, unity },
    ], log: [{ person: 'derek', source: 'code', state: 'waiting', detail: null, at }, { person: 'leeko', source: 'chat', state: 'working', detail: 'Dead ends on the Coast Road', at }] };
    // After open(): the last route added answers first, and the stand-in for Supabase takes every supabase.co address.
    const errors = await open(page, '/admin/team', true, true);
    await page.route('https://hfelpqfoskursqakplxd.supabase.co/**', (route) => {
      const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization' };
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      const right = route.request().headers().authorization === 'Bearer the-right-key';
      return route.fulfill({ status: right ? 200 : 401, headers: cors, json: right ? board : { error: 'no' } });
    });
    await page.getByLabel('Board key').fill('not-the-key');
    await page.getByRole('button', { name: 'Open the board' }).click();
    await expect(page.getByText('That key doesn\u2019t work.')).toBeVisible();
    await page.getByLabel('Board key').fill('the-right-key');
    await page.getByRole('button', { name: 'Open the board' }).click();
    await expect(page.getByText('Derek: your Claude needs you.')).toBeVisible();
    await expect(page.locator('.gl-person.wait')).toContainText('Dog pathing round parked cars');
    const r = await page.evaluate(measure, size.touch);
    expect.soft(r.scrollWidth, 'no sideways scroll').toBeLessThanOrEqual(size.width);
    expect.soft(r.wide, 'nothing sticks out').toEqual([]);
    expect.soft(r.spill, 'no text spills').toEqual([]);
    expect.soft(r.small.filter((s) => !/"Control centre"/.test(s)), 'tap targets').toEqual([]);
    // Remembered on this device.
    await page.reload();
    await expect(page.locator('.gl-person')).toHaveCount(2);
    if (process.env.SITE_SHOTS) await page.screenshot({ path: `${process.env.SITE_SHOTS}/${size.name}-graft-link.png`, fullPage: true });
    expect.soft(errors.filter((e) => !e.includes('401')), 'nothing failed but the wrong key').toEqual([]);
  });
});
