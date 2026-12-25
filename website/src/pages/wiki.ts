/** GraftWiki: the game's how-to, as a contents page you can search and an article per topic. */
import { CONTROLS, WIKI, wikiArticle, type WikiArticle } from '../data/wiki.js';
import { h, icon } from '../lib/dom.js';
import type { Page } from '../lib/router.js';
import { ledger, pageHead, playButton } from './shared.js';

const art = (a: WikiArticle, size = 56) => h('img.wk-ic', { src: `/icons/hg/${a.icon}.webp`, alt: '', width: size, height: size, loading: 'lazy' });
const GROUPS: WikiArticle['group'][] = ['Basics', 'Fighting', 'Getting on', 'Around town'];

export function wikiPage(): Page {
  const list = h('div.wk-groups');
  const empty = h('p.wk-empty', { hidden: true }, 'Nothing on that. Try a simpler word, like “money” or “cab”.');
  const draw = (q: string) => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const hit = (a: WikiArticle) => words.every((w) => `${a.title} ${a.blurb} ${a.lead}`.toLowerCase().includes(w));
    let shown = 0;
    list.replaceChildren(...GROUPS.flatMap((g) => {
      const items = WIKI.filter((a) => a.group === g && hit(a));
      shown += items.length;
      return items.length ? ledger([h('h2.lg-name', g)], h('ul.wk-cards', items.map((a) => h('li', h('a.wk-card', { href: `/wiki/${a.id}` },
        art(a), h('span', h('b', a.title), h('span', a.blurb)))))), '.part') : [];
    }));
    empty.hidden = shown > 0;
  };
  const search = h('input.search-input.wk-search', { type: 'search', placeholder: 'Search GraftWiki', 'aria-label': 'Search GraftWiki', on: { input: (e: Event) => draw((e.target as HTMLInputElement).value) } });
  draw('');
  const el = h('div',
    pageHead('GraftWiki', 'How Brack works, from which button blocks to why you should keep your money in a biscuit tin. It’s on your phone in the game too.', 2),
    h('section.sec.wk-sec', h('div.wrap',
      h('div.wk-searchrow', icon('search', 22), search),
      list, empty,
      h('div.wk-more', h('p', 'You’ll learn more in five minutes on Tanner Road.'), h('div.controls-row', playButton(), h('a.btn', { href: '/town' }, 'Unfold the map'))),
    )),
  );
  return { el, meta: { title: 'GraftWiki', description: 'How to get by in Brack: the buttons, the fights, the money and staying out of the cells. The Hard Graft guide.' } };
}

export function wikiArticlePage(id: string): Page {
  const a = wikiArticle(id);
  if (!a) {
    const el = h('div', pageHead('Not in the wiki', 'We couldn’t find that article. It may have moved.', 2, [['GraftWiki', '/wiki'], ['Not found', '']]),
      h('section.sec', h('div.wrap', h('a.btn.red', { href: '/wiki' }, 'All articles'))));
    return { el, meta: { title: 'GraftWiki', description: 'That article doesn’t exist.' } };
  }
  const idx = WIKI.indexOf(a);
  const next = WIKI[(idx + 1) % WIKI.length];
  const body = a.id === 'controls' ? controls() : a.sections.map((s) => h('section.wk-s',
    h('h2', s.h),
    ...(s.p ?? []).map((t) => h('p', t)),
    s.list ? h('ul', s.list.map((t) => h('li', t))) : null,
  ));
  const el = h('div',
    pageHead(a.title, a.lead, 2, [['GraftWiki', '/wiki'], [a.title, '']]),
    h('section.sec.wk-art', h('div.wrap.wk-layout',
      h('article.wk-body', body),
      a.info ? h('aside.wk-info', h('div.wk-info-head', art(a, 44), h('b', a.title)), h('dl', a.info.flatMap(([k, v]) => [h('dt', k), h('dd', v)]))) : null,
    )),
    h('section.sec.wk-next', { style: { paddingTop: 0 } }, h('div.wrap',
      h('a.wk-card.big', { href: `/wiki/${next.id}` }, art(next), h('span', h('small', 'Next article'), h('b', next.title), h('span', next.blurb))),
      h('a.textbtn', { href: '/wiki', style: { marginTop: '20px', display: 'inline-block' } }, 'All articles'),
    )),
  );
  return { el, meta: { title: `${a.title}: GraftWiki`, description: a.blurb } };
}

/** The controls, with a tab for each way of playing. Touch first on a touch screen. */
function controls(): HTMLElement {
  const devices: [string, number][] = [['Touch', 3], ['Keyboard', 1], ['Controller', 2]];
  const start = window.matchMedia('(pointer: coarse)').matches ? 0 : 1;
  const tables = h('div');
  const tabs = h('div.wk-tabs', { role: 'tablist', 'aria-label': 'How you play' });
  const show = (i: number) => {
    tabs.querySelectorAll('button').forEach((b, j) => { b.setAttribute('aria-selected', String(i === j)); b.classList.toggle('on', i === j); });
    const col = devices[i][1];
    tables.replaceChildren(...CONTROLS.map((g) => h('section.wk-s', h('h2', g.title), h('table.wk-keys', h('tbody', g.rows.map((r) =>
      h('tr', h('td', r[0]), h('td', r[col] === '—' ? h('span.wk-none', 'Not on this') : h('kbd', r[col])))))))));
  };
  devices.forEach(([name], i) => tabs.append(h('button', { type: 'button', role: 'tab', on: { click: () => show(i) } }, name)));
  show(start);
  return h('div', tabs, tables, h('section.wk-s', h('h2', 'Chaining combos'), h('p', 'Press the next button just as the last hit lands and your attacks flow into a combo. Mashing makes your fighter flail and leaves you open.')));
}
