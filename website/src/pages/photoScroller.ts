/**
 * A row of pictures you swipe through, in named groups: swipe, use the arrows, or press a group's name to jump to it.
 * Only the pictures near the one on show are downloaded.
 */
import type { PhotoSet } from '../data/content.js';
import { h, icon, reducedMotion } from '../lib/dom.js';

/** Pictures fetched either side of the one on show. */
const NEAR = 2;

export function photoScroller(sets: PhotoSet[], label: string, note: string): HTMLElement {
  const shots = sets.flatMap((s, group) => s.shots.map((p, i) => ({ ...p, group, i, of: s.shots.length })));
  const imgs = shots.map(() => h('img', { alt: '', width: 960, height: 540, decoding: 'async' }) as HTMLImageElement);
  const slides = shots.map((p, i) => h('figure.ps-slide', imgs[i], h('figcaption', h('span', p.caption), h('span.ps-n', `${p.i + 1} of ${p.of}`))));
  const track = h('div.ps-track', { tabindex: '0', role: 'group', 'aria-label': `${label}: ${shots.length} pictures` }, slides);
  const tabs = sets.map((s, g) => h('button.chip', { type: 'button', 'aria-pressed': String(g === 0), on: { click: () => to(shots.findIndex((p) => p.group === g), false) } }, s.name));
  const bar = h('div.ps-sets', { role: 'group', 'aria-label': 'Jump to' }, tabs);
  const arrow = (dir: 1 | -1, name: string) => h(`button.icon-btn.ps-arrow${dir > 0 ? '.next' : ''}`, { type: 'button', 'aria-label': name, on: { click: () => to(at + dir) } }, icon('back', 24)) as HTMLButtonElement;
  const prev = arrow(-1, 'Previous picture');
  const next = arrow(1, 'Next picture');

  let at = -1;
  const show = (i: number) => {
    if (i === at) return;
    const group = at < 0 ? -1 : shots[at].group;
    at = i;
    for (let j = Math.max(0, i - NEAR); j <= Math.min(shots.length - 1, i + NEAR); j++) if (!imgs[j].hasAttribute('src')) imgs[j].src = shots[j].src;
    prev.disabled = i === 0;
    next.disabled = i === shots.length - 1;
    if (shots[i].group === group) return;
    tabs.forEach((t, g) => t.setAttribute('aria-pressed', String(g === shots[i].group)));
    const t = tabs[shots[i].group];
    bar.scrollTo({ left: t.offsetLeft - (bar.clientWidth - t.offsetWidth) / 2, behavior: reducedMotion() ? 'auto' : 'smooth' });
  };
  const step = () => slides[1].offsetLeft - slides[0].offsetLeft;
  const to = (i: number, glide = true) => {
    const n = Math.max(0, Math.min(shots.length - 1, i));
    show(n);
    track.scrollTo({ left: n * step(), behavior: glide && !reducedMotion() ? 'smooth' : 'instant' });
  };
  let settle = 0;
  track.addEventListener('scroll', () => {
    clearTimeout(settle);
    settle = window.setTimeout(() => step() && show(Math.max(0, Math.min(shots.length - 1, Math.round(track.scrollLeft / step())))), 60);
  }, { passive: true });
  track.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    to(at + (e.key === 'ArrowRight' ? 1 : -1));
  });
  show(0);
  return h('section.ps', { 'aria-label': label }, bar, track, h('div.ps-foot', h('p', note), h('div.ps-arrows', prev, next)));
}
