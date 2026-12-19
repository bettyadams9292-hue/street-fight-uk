import { ART } from '../data/content.js';
import { h } from '../lib/dom.js';
import type { Page } from '../lib/router.js';
import { pageHead } from './shared.js';

export function notFoundPage(): Page {
  const el = h('div',
    pageHead('Wrong turn', 'There\u2019s nothing at this address. It may have moved, or the link was mistyped.', ART.streets[1]),
    h('section.sec', h('div.wrap.controls-row', h('a.btn.red', { href: '/' }, 'Go to the homepage'), h('a.btn', { href: '/radio' }, 'Open the radio'))),
  );
  return { el, meta: { title: 'Page not found', description: 'This page doesn\u2019t exist.' } };
}
