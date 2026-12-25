/**
 * Films the website, smoothly even on a slow machine: the page runs at a third of its speed (its animations, timers and
 * clock alike), is recorded as it goes, and the film is played back at the right speed. For looking at motion; never in
 * the checks.
 *   node tools/site/film.mjs <out.mp4> <width> <height> <script.json>      (website built and served on BASE)
 * The script is a list of steps: {"go":"/game"} {"wait":1.5} {"scroll":900,"over":2} {"to":".reel","over":2} {"click":"a[href='/game']"} {"run":"…"}
 */
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [out, w, h, file] = process.argv.slice(2);
const steps = JSON.parse(readFileSync(file, 'utf8'));
const BASE = process.env.BASE ?? 'http://localhost:4599';
const SLOW = Number(process.env.SLOW ?? 3);
const phone = +w < 700, DPR = +(process.env.DPR ?? 1);
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: DPR, colorScheme: 'dark', isMobile: phone, hasTouch: phone });
const page = await ctx.newPage();
await page.addInitScript((slow) => {
  localStorage.setItem('hg.site.joinAsked', JSON.stringify({ at: Date.now(), n: 1 }));
  const st = window.setTimeout.bind(window), si = window.setInterval.bind(window), now = Date.now.bind(Date), t0 = now();
  window.setTimeout = (f, ms = 0, ...a) => st(f, ms * slow, ...a);
  window.setInterval = (f, ms = 0, ...a) => si(f, ms * slow, ...a);
  Date.now = () => t0 + (now() - t0) / slow;
}, SLOW);
const cdp = await ctx.newCDPSession(page);
await cdp.send('Animation.enable');
await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 / SLOW });
const dir = mkdtempSync(join(tmpdir(), 'film-'));
const shots = [];
cdp.on('Page.screencastFrame', (f) => {
  const name = join(dir, `${String(shots.length).padStart(5, '0')}.jpg`);
  writeFileSync(name, Buffer.from(f.data, 'base64'));
  shots.push([name, f.metadata.timestamp]);
  cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
});
const rest = (s) => new Promise((r) => setTimeout(r, s * SLOW * 1000));
let rolling = false;
for (const s of steps) {
  if (s.go) {
    await page.goto(BASE + s.go, { waitUntil: 'commit' });
    if (!rolling) { rolling = true; await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: +w * DPR, maxHeight: +h * DPR }); }
  }
  if (s.click) await page.evaluate((q) => { document.querySelector(q).click(); }, s.click);
  if (s.run) await page.evaluate(s.run);
  if (s.scroll || s.to) {
    // `to` puts something in the middle of the screen.
    const by = s.scroll ?? await page.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return r.top + r.height / 2 - innerHeight / 2 - 30; }, s.to);
    await page.evaluate(([by, ms]) => new Promise((done) => {
      const from = scrollY, t0 = performance.now(), ease = (x) => (x < 0.5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2);
      const go = () => { const p = Math.min(1, (performance.now() - t0) / ms); scrollTo({ top: from + by * ease(p), behavior: 'instant' }); if (p < 1) requestAnimationFrame(go); else done(); };
      go();
    }), [by, s.over * SLOW * 1000]);
  }
  if (s.wait) await rest(s.wait);
}
await cdp.send('Page.stopScreencast');
await browser.close();
const list = shots.map(([n, t], i) => `file '${n}'\nduration ${(((shots[i + 1]?.[1] ?? t + 0.1) - t) / SLOW).toFixed(5)}`).join('\n');
writeFileSync(join(dir, 'list.txt'), list);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-vf', 'fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '22', '-preset', 'veryfast', '-movflags', '+faststart', out]);
rmSync(dir, { recursive: true });
console.log(out, shots.length, 'frames');
