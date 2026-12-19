/** Responsive images from static/img (made by scripts/make-images.mjs), so phones never download desktop art. */
import { h } from './dom.js';

/** Fighters' sizes at full height in the originals (width × height), for srcset widths. */
const FIGHTER: Record<number, [number, number]> = { 1: [655, 1528], 2: [558, 1536], 3: [564, 1533], 4: [664, 1536], 5: [545, 1518] };

type Opts = Record<string, unknown>;

export function streetImg(n: number, alt = '', sizes = '100vw', opts: Opts = {}): HTMLElement {
  return h('img', {
    src: `/img/street-${n}-1024.webp`,
    srcset: [640, 1024, 1672].map((w) => `/img/street-${n}-${w}.webp ${w}w`).join(', '),
    sizes, alt, width: 1672, height: 941, loading: 'lazy', decoding: 'async', ...opts,
  });
}

export function fighterImg(n: number, sizes: string, opts: Opts = {}): HTMLElement {
  const [w, hgt] = FIGHTER[n];
  const at = (px: number) => Math.round((w * px) / hgt);
  return h('img', {
    src: `/img/fighter-${n}-700.webp`,
    srcset: `/img/fighter-${n}-700.webp ${at(700)}w, /img/fighter-${n}-1200.webp ${at(1200)}w`,
    sizes, alt: '', width: at(1200), height: 1200, loading: 'lazy', decoding: 'async', ...opts,
  });
}

export function logoImg(sizes: string, opts: Opts = {}): HTMLElement {
  return h('img', {
    src: '/img/logo-480.webp', srcset: '/img/logo-480.webp 480w, /img/logo-900.webp 900w', sizes,
    alt: 'Hard Graft by Cali Labs', width: 900, height: 424, decoding: 'async', ...opts,
  });
}

/** A street painting as a CSS background (page headers, bands): the mid size is plenty under a dark wash. */
export const streetBg = (n: number): string => `url("/img/street-${n}-1024.webp")`;
