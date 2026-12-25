/**
 * The night skyline behind the pages: Leeko's painting in two pictures (static/img/sky), the town in front and the
 * moon, clouds and red glow behind it. Fixed to the bottom of the screen; as you scroll they slide sideways, the town
 * faster than the sky, easing to a stop at each end of the painting and back again. Each picture is its own GPU layer
 * moved only by a transform, and the glide runs only while there's something to catch up with.
 */
import { h, reducedMotion } from './dom.js';

/** How much of the painting's spare width each picture uses: the difference is the depth. */
const LAYERS: [string, number][] = [['back', 0.45], ['town', 1]];
/** Pixels the town slides for each pixel scrolled, at its quickest. */
const SPEED = 0.16;
/** How much of the gap is left after a second: lower catches up sooner. */
const CATCH_UP = 0.0008;

export function skyline(): HTMLElement {
  const layers = LAYERS.map(([name]) => h(`div.sky-layer.${name}`));
  const el = h('div.sky', { 'aria-hidden': 'true' }, layers);
  let spare = 0;
  let at = 0, last = 0, running = false;

  const place = () => {
    if (spare <= 0) return;
    const along = (1 - Math.cos((at * SPEED * 2) / spare)) / 2;
    layers.forEach((l, i) => (l.style.transform = `translate3d(${(-along * spare * LAYERS[i][1]).toFixed(2)}px,0,0)`));
  };
  const measure = () => {
    spare = layers[0].offsetWidth - el.clientWidth;
    place();
  };
  const frame = (now: number) => {
    // The first frame's time can be a touch before the scroll that started it: never step backwards.
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
    last = now;
    const gap = Math.max(0, scrollY) - at;
    at += gap * (1 - CATCH_UP ** dt);
    if (Math.abs(gap) < 0.5) { at = Math.max(0, scrollY); running = false; } else requestAnimationFrame(frame);
    place();
  };
  addEventListener('scroll', () => {
    if (running || reducedMotion()) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }, { passive: true });
  new ResizeObserver(measure).observe(el);
  return el;
}
