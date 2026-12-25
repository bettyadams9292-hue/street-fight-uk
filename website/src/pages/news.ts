/** News and development updates: the list with filters, and each article. */
import { ARTICLES, type NewsCategory } from '../data/content.js';
import { fmtDate, h } from '../lib/dom.js';
import type { Page } from '../lib/router.js';
import { newsCard } from './home.js';
import { photoScroller } from './photoScroller.js';
import { pageHead } from './shared.js';
import { suggestBox } from './suggest.js';

const img = (src: string, alt: string, o: Record<string, unknown> = {}) => h('img', { src, alt, loading: 'lazy', decoding: 'async', ...o });


const CATS: NewsCategory[] = ['Development diary', 'Game update', 'Music release', 'Cartoons', 'Online', 'Community', 'Patch notes'];

export function newsPage(): Page {
  const featured = ARTICLES.find((a) => a.featured) ?? ARTICLES[0];
  const grid = h('ul.news-grid');
  let filter: NewsCategory | null = (new URLSearchParams(location.search).get('category') as NewsCategory) || null;
  const used = CATS.filter((c) => ARTICLES.some((a) => a.category === c));
  const chips = h('div.chips', { role: 'group', 'aria-label': 'Filter by category' },
    [null, ...used].map((c) => h('button.chip', { type: 'button', 'aria-pressed': String(c === filter), on: { click: (e: Event) => {
      filter = c;
      chips.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
      history.replaceState(null, '', c ? `/news?category=${encodeURIComponent(c)}` : '/news');
      render();
    } } }, c ?? 'Everything')));
  const render = () => {
    const list = ARTICLES.filter((a) => (!filter || a.category === filter) && (filter || a !== featured));
    // Three to a row, with the first two or four wider when that's what stops a card being left on its own at the end.
    grid.dataset.wide = list.length < 2 ? '0' : list.length % 3 === 2 ? '2' : list.length % 3 === 1 && list.length > 3 ? '4' : '0';
    grid.replaceChildren(...list.map(newsCard));
  };
  render();

  const el = h('div',
    pageHead('News', 'New streets, new records, new cartoons and how the full game’s coming on.', 3),
    h('section.sec', h('div.wrap',
      h('a.news-feature', { href: `/news/${featured.slug}` },
        h('div.img', img(featured.image, '', { width: 1200, height: 750 })),
        h('div', h('div.news-meta', h('span.cat', featured.category), h('time', { datetime: featured.date }, fmtDate(featured.date))), h('h2', featured.title), h('p', featured.summary))),
      h('div.sec-head', { style: { marginBottom: '32px' } }, h('h2.h-sub', 'The lot'), chips),
      grid,
    )),
  );
  return { el, meta: { title: 'News', description: 'What’s happening with Hard Graft: the game, the music and the cartoons, from the people making them.' } };
}

export function articlePage(slug: string): Page {
  const a = ARTICLES.find((x) => x.slug === slug);
  if (!a) {
    return {
      el: h('div', pageHead('Not found', 'We never wrote that one. Or we did, and it’s moved.', 3, [['News', '/news']]), h('section.sec', h('div.wrap', h('a.btn', { href: '/news' }, 'All news')))),
      meta: { title: 'Not found | News', description: 'That article doesn\u2019t exist.' },
    };
  }
  const more = ARTICLES.filter((x) => x !== a).slice(0, 3);
  const box = a.suggest ? suggestBox(a.suggest.heading, a.suggest.intro) : null;
  const el = h('div',
    h('header.page-head',
      h('div.bg', { 'aria-hidden': 'true' }, h('div.ph-pic', { style: { backgroundImage: `url("${a.image}")` } })),
      h('div.wrap',
        h('nav.crumbs', { 'aria-label': 'Breadcrumb' }, h('a', { href: '/news' }, 'News'), h('span', { 'aria-hidden': 'true' }, '/'), h('span', a.category)),
        h('h1', { style: { fontSize: 'clamp(var(--t-3xl), 7vw, var(--t-5xl))', maxWidth: '16ch' } }, a.title),
        h('div.news-meta', { style: { marginTop: '20px' } }, h('time', { datetime: a.date }, fmtDate(a.date)), h('span', 'The Hard Graft team')))),
    h('section.sec', h('div.wrap.article-page', h('div',
      h('article.article', h('figure.article-hero', img(a.image, '', { width: 1600, height: 685 })), a.body.map((p, i) => [h('p', p), i === 0 && a.photos ? photoScroller(a.photos.sets, a.photos.label, a.photos.note) : null]),
        a.gallery?.length ? h('div.article-gallery', a.gallery.map((g) => h('figure', img(g.src, g.alt, { width: 1600, height: 776 }), h('figcaption', g.caption)))) : null),
      box?.el ?? null),
      h('aside.article-more', { 'aria-labelledby': 'more-title' }, h('h2.h-sub', { id: 'more-title' }, 'More news'), h('ul.news-grid', more.map(newsCard))))),
  );
  return { el, meta: { title: a.title, description: a.summary, image: a.image }, dispose: box?.dispose };
}
