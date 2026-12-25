import { h } from '../lib/dom.js';
import type { Page } from '../lib/router.js';
import { pageHead } from './shared.js';

/** Where most people were heading: the pages a wrong link usually meant. */
const WAYS: [string, string, string][] = [
  ['The Game', '/game', 'What you’re in for'],
  ['The Town', '/town', 'Brack, from above'],
  ['GraftWiki', '/wiki', 'How to get by'],
  ['Spliffify', '/music', 'The music'],
  ['Community', '/community', 'The forum, where people talk'],
  ['Store', '/store', 'The game, cash and lives'],
  ['Your account', '/account', 'Log in, licences and purchases'],
  ['News', '/news', 'What we’ve been up to'],
];

export function notFoundPage(): Page {
  const el = h('div',
    pageHead('Wrong turn', 'There’s nothing down here but bins. The page has moved, or the link’s got a typo in it.', 2),
    h('section.sec.nf', h('div.wrap',
      h('div.controls-row', h('a.btn.red', { href: '/' }, 'Back to the main road')),
      h('h2.h-sub.nf-title', 'Places that do exist'),
      h('ul.nf-list', WAYS.map(([label, href, note]) => h('li', h('a', { href }, h('b', label), h('span', note))))),
    )),
  );
  return { el, meta: { title: 'Page not found', description: 'This page doesn\u2019t exist.' } };
}
