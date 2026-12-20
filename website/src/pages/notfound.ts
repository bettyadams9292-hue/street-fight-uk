import { h } from '../lib/dom.js';
import type { Page } from '../lib/router.js';
import { pageHead } from './shared.js';

export function notFoundPage(): Page {
  const el = h('div',
    pageHead('Wrong turn', 'We can\u2019t find that page. It may have moved, or there might be a typo in the link.', 2),
    h('section.sec', h('div.wrap.controls-row', h('a.btn.red', { href: '/' }, 'Go to the homepage'), h('a.btn', { href: '/music' }, 'Open Spliffify'))),
  );
  return { el, meta: { title: 'Page not found', description: 'This page doesn\u2019t exist.' } };
}
