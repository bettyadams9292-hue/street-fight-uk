/** The Store's pack art, by Leeko (static/img/store, one picture a product id). What's in the pack is written on it. */
import { h } from '../lib/dom.js';

export function bundleArt(id: string): HTMLElement {
  return h('span.bundle-art', { 'aria-hidden': 'true' }, h('img', { src: `/img/store/${id}.webp`, alt: '', width: 480, height: 480, loading: 'lazy', decoding: 'async' }));
}
