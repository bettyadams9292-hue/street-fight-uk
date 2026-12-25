/**
 * The town in one swipe: a picture of each place with its name and line, the next one showing at the edge. Swipe, use
 * the arrows (or the arrow keys), or press a place's name. On the homepage and The Game.
 */
import { PLACES } from '../data/content.js';
import { h, icon, reducedMotion } from '../lib/dom.js';
import { streetImg } from '../lib/img.js';

export function townSwiper(): HTMLElement {
  const last = PLACES.length - 1;
  const slides = PLACES.map((p) => h('figure.town-panel', streetImg(p.art, '', '(max-width: 640px) 160vw, 90vw'), h('figcaption.town-cap', h('h3', p.name), h('p', p.line))));
  const track = h('div.town-track', { tabindex: '0', role: 'group', 'aria-label': `Places in Brack: ${PLACES.length} pictures` }, slides);
  const tabs = PLACES.map((p, i) => h('button.town-tab', { type: 'button', 'aria-pressed': 'false', on: { click: () => to(i) } }, p.name));
  const bar = h('div.town-tabs', { role: 'group', 'aria-label': 'Go to' }, tabs);
  const prev = h('button.icon-btn.ps-arrow', { type: 'button', 'aria-label': 'Previous place', on: { click: () => to(at - 1) } }, icon('back', 28)) as HTMLButtonElement;
  const next = h('button.icon-btn.ps-arrow.next', { type: 'button', 'aria-label': 'Next place', on: { click: () => to(at + 1) } }, icon('back', 28)) as HTMLButtonElement;

  let at = -1;
  const show = (i: number) => {
    if (i === at) return;
    const first = at < 0;
    at = i;
    prev.disabled = i === 0;
    next.disabled = i === last;
    tabs.forEach((t, j) => t.setAttribute('aria-pressed', String(j === i)));
    slides.forEach((s, j) => s.classList.toggle('on', j === i));
    if (!first) bar.scrollTo({ left: tabs[i].offsetLeft - (bar.clientWidth - tabs[i].offsetWidth) / 2, behavior: reducedMotion() ? 'auto' : 'smooth' });
  };
  const step = () => slides[1].offsetLeft - slides[0].offsetLeft;
  const to = (i: number) => {
    const n = Math.max(0, Math.min(last, i));
    show(n);
    track.scrollTo({ left: n * step(), behavior: reducedMotion() ? 'instant' : 'smooth' });
  };
  let settle = 0;
  track.addEventListener('scroll', () => {
    clearTimeout(settle);
    settle = window.setTimeout(() => step() && show(Math.max(0, Math.min(last, Math.round(track.scrollLeft / step())))), 60);
  }, { passive: true });
  track.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    to(at + (e.key === 'ArrowRight' ? 1 : -1));
  });
  slides.forEach((s, i) => s.addEventListener('click', () => { if (i !== at) to(i); }));
  show(0);
  return h('div.town-swipe', track, h('div.wrap.town-nav', bar, h('div.ps-arrows', prev, next)));
}
