/**
 * The site's motion: a night walk through Brack (website/DESIGN.md, Motion). Five moves, used everywhere:
 *
 *   walk     the camera goes down a painted street, near and far at different speeds (painting.ts)
 *   shutter  pictures, and whole pages, are uncovered by a shop's roller shutter going up
 *   rise     headings come up from behind an edge
 *   step out fighters come forward out of the dark
 *   stamp    the rubber stamps are stamped
 *
 * Anything tied to scrolling is a CSS scroll-driven animation, so the browser runs it and there's no script on the
 * scroll (script did it once and it stuttered on iPhones). Browsers without those just don't get those. Everything
 * else plays once, when it comes into view. `html.mo` turns it all on: without it (reduced motion, no script) every
 * page is complete and still.
 */
import { h } from './dom.js';

const still = matchMedia('(prefers-reduced-motion: reduce)');
export const moving = (): boolean => !still.matches;

const root = document.documentElement;
const setMode = () => root.classList.toggle('mo', moving());
setMode();
still.addEventListener('change', () => { setMode(); if (still.matches) document.querySelectorAll('.rv').forEach((e) => e.classList.add('in')); });

// ------------------------------------------------------------------------------------ coming into view
const seen = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    seen.unobserve(e.target);
    e.target.classList.add('in');
    const shut = e.target.querySelector(':scope > .shut');
    if (shut) shut.addEventListener('animationend', () => shut.remove(), { once: true });
  }
}, { rootMargin: '0px 0px -5% 0px', threshold: 0.04 });

/** Scenes that keep moving by themselves (rain, lamps) only do while they're on screen. */
const onScreen = new IntersectionObserver((entries) => entries.forEach((e) => e.target.classList.toggle('live', e.isIntersecting)), { rootMargin: '80px' });

type Move = 'rise' | 'shutter' | 'step' | 'stamp' | 'deal' | 'rule';
/** What moves, and how. A page needs nothing of its own to be in here; anything not listed keeps still on purpose. */
// Never one inside another: a thing waiting behind something else that's still covered would wait too long.
const CAST: [Move, string][] = [
  ['rise', '.h-sec, .online-band h1, .online-band h2, .join-band h2, .page-head h1, .orig-card h2, .article-more h2, .cartoons-intro h2, .nf-title'],
  ['shutter', '.orig-pic, .trailer, .news-feature .img, .news-card .img, .article-hero, .article-gallery figure, .acct-art, .full-shots li, .tm-stage'],
  ['step', '.lineup'],
  ['stamp', '.stamp:not(.boss-panel .stamp)'],
  ['deal', '.store-grid, .pa-list, .pa-uses, .nf-list, .wk-cards'],
  ['rule', '.entries'],
];
/** Lists whose things arrive one after the other, however many there are: never more than this many waits. */
const MAX_WAIT = 7;

/** Give a freshly built page its moves. */
export function choreograph(view: HTMLElement): void {
  view.querySelectorAll('.pt, .rain').forEach((e) => onScreen.observe(e));
  if (!moving()) return;
  for (const [move, sel] of CAST) {
    view.querySelectorAll<HTMLElement>(sel).forEach((el) => {
      if (el.classList.contains('rv') || el.closest('dialog, [hidden]')) return;
      el.classList.add('rv', `rv-${move}`);
      if (move === 'shutter') {
        el.prepend(h('i.shut', { 'aria-hidden': 'true' }));
        const row = el.closest('li');
        if (row?.parentElement) el.style.setProperty('--i', String(Math.min(3, [...row.parentElement.children].indexOf(row) % 4)));
      }
      if (move === 'deal' || move === 'rule' || move === 'step') [...el.children].forEach((c, i) => (c as HTMLElement).style.setProperty('--i', String(Math.min(MAX_WAIT, i))));
      seen.observe(el);
    });
  }
}

// ------------------------------------------------------------------------------------ from page to page
interface Swap { ready: Promise<void>; finished: Promise<void> }
type WithSwap = Document & { startViewTransition?: (fn: () => Promise<void> | void) => Swap };

/** The picture pressed on the way to a page that opens with the same one: it travels there. */
let carried: HTMLElement | null = null;
document.addEventListener('click', (e) => {
  carried = (e.target as Element).closest?.('a')?.querySelector<HTMLElement>('.news-card .img img, .news-feature .img img, .img img') ?? null;
}, true);

const wait = (ms: number) => new Promise<void>((r) => { setTimeout(r, ms); });

/**
 * Change the page behind a moving picture of the old one. Between places in Brack the old page rolls up like a
 * shutter; inside one place (the forum, Spliffify, your account) it's a quick fade. The change itself never waits on
 * the animation, and a browser that can't do it simply changes.
 */
export function swap(change: () => void, how: 'shutter' | 'fade'): void {
  const doc = document as WithSwap;
  if (!moving() || !doc.startViewTransition || document.hidden) { carried = null; change(); return; }
  const from = carried?.isConnected ? carried : null;
  carried = null;
  if (from) from.style.viewTransitionName = 'picture';
  root.dataset.swap = from ? 'picture' : how;
  const t = doc.startViewTransition(async () => {
    if (from) from.style.viewTransitionName = '';
    change();
    const to = from ? document.querySelector<HTMLImageElement>('.article-hero img') : null;
    if (to) { to.loading = 'eager'; to.style.viewTransitionName = 'picture'; to.closest('.rv')?.classList.add('in', 'open'); }
    // Let the new page's first picture arrive if it's nearly here, but never hold the page up for it.
    const first = to ?? document.querySelector<HTMLImageElement>('#view img');
    if (first) await Promise.race([first.decode().catch(() => {}), wait(180)]);
  });
  void t.ready.catch(() => {});
  void t.finished.finally(() => {
    delete root.dataset.swap;
    document.querySelectorAll<HTMLElement>('.article-hero img').forEach((i) => (i.style.viewTransitionName = ''));
  });
}

// ------------------------------------------------------------------------------------ the pointer
/** The hero leans a little with a mouse. Nothing on touch. Returns its clean-up. */
export function lean(el: HTMLElement): () => void {
  if (!moving() || !matchMedia('(hover: hover) and (pointer: fine)').matches) return () => {};
  let tx = 0, ty = 0, x = 0, y = 0, running = false;
  const step = () => {
    x += (tx - x) * 0.07; y += (ty - y) * 0.07;
    el.style.setProperty('--mx', x.toFixed(4)); el.style.setProperty('--my', y.toFixed(4));
    running = Math.abs(tx - x) + Math.abs(ty - y) > 0.002;
    if (running) requestAnimationFrame(step);
  };
  const move = (e: PointerEvent) => {
    if (scrollY > innerHeight) return;
    tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5;
    if (!running) { running = true; requestAnimationFrame(step); }
  };
  addEventListener('pointermove', move, { passive: true });
  return () => removeEventListener('pointermove', move);
}
