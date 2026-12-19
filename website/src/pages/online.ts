/** Hard Graft Online: the future multiplayer mode. A teaser now, built to grow into the online portal. */
import { ONLINE_LIVE } from '../config.js';
import { ART, ONLINE_FEATURES } from '../data/content.js';
import { h } from '../lib/dom.js';
import type { Page } from '../lib/router.js';
import { img } from './shared.js';

export function onlinePage(): Page {
  const el = h('div',
    h('section.online-band', { style: { minHeight: '100svh' }, 'aria-labelledby': 'online-h1' },
      h('div.bg', { style: { backgroundImage: `url("${ART.streets[1]}")` }, 'aria-hidden': 'true' }),
      img(ART.fighters[0], '', { class: 'fig b', 'aria-hidden': 'true' }),
      img(ART.fighters[2], '', { class: 'fig', 'aria-hidden': 'true' }),
      h('div.wrap', { style: { paddingTop: 'calc(var(--nav-h) + 40px)' } },
        h('span.stamp', ONLINE_LIVE ? 'Servers live' : 'Coming soon'),
        h('h1', { id: 'online-h1', style: { fontSize: 'clamp(var(--t-3xl), 8vw, 7rem)', fontWeight: 900, textTransform: 'uppercase', maxWidth: '10ch', lineHeight: .88 } }, 'Your streets. Your crew. Your rules.'),
        h('p.lede', 'The world doesn\u2019t stop when you log off. Take your character online, enter shared worlds and prove yourself against other players.'),
        h('div.online-actions', h('a.btn', { href: '/community/c/multiplayer' }, 'Talk about online'), h('a.textbtn', { href: '/news' }, 'Online news')),
      ),
    ),
    h('section.sec', { 'aria-labelledby': 'planned-title' }, h('div.wrap',
      h('div.sec-head', h('h2.h-sec', { id: 'planned-title' }, 'What\u2019s planned'), h('p.muted', 'Plans, not promises. None of this is playable yet.')),
      h('div.features', ONLINE_FEATURES.map((f) => h('article.feature', h('h3', f.title), h('p', f.body)))),
    )),
    h('section.sec', { 'aria-labelledby': 'status-title' }, h('div.wrap.split',
      h('div', h('h2.h-sub', { id: 'status-title' }, 'Server status')),
      h('div',
        h('p.lede', ONLINE_LIVE ? 'Servers are up.' : 'There are no Hard Graft Online servers yet.'),
        h('p.muted', 'When they go live, this page becomes the online portal: server status, your character, your crew and the leaderboards. Until then, the best place to shape it is the Multiplayer Discussion board.'),
      ),
    )),
  );
  return { el, meta: { title: 'Hard Graft Online', description: 'Hard Graft Online is coming: dedicated servers, your own character, player battles, crews and rivalries.', image: ART.streets[1] } };
}
