/**
 * One of Leeko's street paintings as a place you can walk into. The painting itself, and its nearest walls and paving
 * again on top (static/img/depth, scripts/make-depth.py): moved at two speeds about the point the street runs to, it
 * has depth. Its lamps flicker now and then. With reduced motion it's simply the painting.
 *
 * It fills its box the way object-fit: cover does. What moves it is in static/css/motion.css.
 */
import { h } from './dom.js';
import { streetImg } from './img.js';
import { moving } from './motion.js';

/** Where each street runs to, per cent across and down. */
const RUNS_TO: Record<number, [number, number]> = { 1: [37, 57], 2: [62, 57], 3: [36, 58], 4: [40, 50] };

/** Lamps in the paintings: across, down, how wide the glow is (all per cent of the painting), and its colour. */
const LAMPS: Record<number, [number, number, number, 'r' | 'a' | 'w'][]> = {
  1: [[39.2, 7.6, 15, 'r'], [38.6, 37.6, 7, 'r'], [84.6, 47.6, 9, 'a'], [51.1, 15.6, 1.6, 'r']],
  2: [[37.2, 25.6, 13, 'r'], [73, 10.2, 12, 'w'], [54.6, 41, 6, 'w']],
  3: [[37.6, 5.2, 15, 'r'], [37, 27.4, 8, 'r'], [90.2, 42, 9, 'a'], [66, 50, 6, 'a']],
  4: [[24.6, 23, 13, 'a'], [36.4, 27.8, 7, 'w'], [78, 40, 6, 'r']],
};

interface Opts { sizes?: string; eager?: boolean; cls?: string; lamps?: boolean }

export function painting(n: number, { sizes = '100vw', eager = false, cls = '', lamps = true }: Opts = {}): HTMLElement {
  const [x, y] = RUNS_TO[n];
  const load = { loading: eager ? 'eager' : 'lazy', fetchpriority: eager ? 'high' : null };
  const far = h('div.pt-far', streetImg(n, '', sizes, load));
  const inner = h('div.pt-in', far);
  if (moving()) {
    if (lamps) LAMPS[n].forEach(([lx, ly, w, c], i) => far.append(h(`i.lamp.${c}`, { style: { left: `${lx}%`, top: `${ly}%`, width: `${w}%`, animationDelay: `${-(i * 2.7 + n)}s` } })));
    inner.append(h('div.pt-near', h('img', {
      src: `/img/depth/street-${n}-near-1024.webp`,
      srcset: [1024, 1672].map((w) => `/img/depth/street-${n}-near-${w}.webp ${w}w`).join(', '),
      sizes, alt: '', width: 1672, height: 941, decoding: 'async', loading: eager ? 'eager' : 'lazy',
    })));
  }
  const el = h('div.pt', { 'aria-hidden': 'true', class: cls }, inner);
  el.style.setProperty('--vx', `${x}%`);
  el.style.setProperty('--vy', `${y}%`);
  return el;
}

/** Rain, in front of a scene. Two sheets at different speeds; one on a phone (motion.css). Nothing with reduced motion. */
export const rain = (): HTMLElement | null => (moving() ? h('div.rain', { 'aria-hidden': 'true' }, h('i'), h('i')) : null);
