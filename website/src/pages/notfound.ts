import { h } from '../lib/dom.js';
import type { Page } from '../lib/router.js';
import { pageHead } from './shared.js';

/** Where most people were heading: the pages a wrong link usually meant. */
const WAYS: [string, string, string][] = [
  ['The Game', '/game', 'What Hard Graft is and how it plays'],
  ['The Town', '/town', 'The map of Brack'],
  ['GraftWiki', '/wiki', 'How to play'],
  ['Spliffify', '/music', 'The music'],
  ['Community', '/community', 'The forum'],
  ['Store', '/store', 'The game, cash and lives'],
  ['Your account', '/account', 'Log in, licences and purchases'],
  ['News', '/news', 'Updates from Cali Labs'],
];

export function notFoundPage(): Page {
  const el = h('div',
    pageHead('Wrong turn', 'We can\u2019t find that page. It may have moved, or there might be a typo in the link.', 2),
    h('section.sec.nf', h('div.wrap',
      h('div.controls-row', h('a.btn.red', { href: '/' }, 'Go to the homepage')),
      h('h2.h-sub.nf-title', 'Or try one of these'),
      h('ul.nf-list', WAYS.map(([label, href, note]) => h('li', h('a', { href }, h('b', label), h('span', note))))),
    )),
  );
  return { el, meta: { title: 'Page not found', description: 'This page doesn\u2019t exist.' } };
}
