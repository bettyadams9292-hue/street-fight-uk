/** Hard Graft Online: the future multiplayer mode. A teaser now, built to grow into the online portal. */
import { ONLINE_LIVE } from '../config.js';
import { ONLINE_FEATURES } from '../data/content.js';
import { fighterImg, streetBg } from '../lib/img.js';
import { h } from '../lib/dom.js';
import type { Page } from '../lib/router.js';
import { joinButton } from './shared.js';

export function onlinePage(): Page {
  const el = h('div',
    h('section.online-band', { style: { minHeight: '100svh' }, 'aria-labelledby': 'online-h1' },
      h('div.bg', { style: { backgroundImage: streetBg(2) }, 'aria-hidden': 'true' }),
      fighterImg(1, '30vw', { class: 'fig b', 'aria-hidden': 'true' }),
      fighterImg(3, '40vw', { class: 'fig', 'aria-hidden': 'true', loading: 'eager' }),
      h('div.wrap', { style: { paddingTop: 'calc(var(--nav-h) + 40px)' } },
        h('span.stamp', ONLINE_LIVE ? 'Servers live' : 'Coming soon'),
        h('h1', { id: 'online-h1', style: { fontSize: 'clamp(var(--t-3xl), 8vw, 7rem)', fontWeight: 900, textTransform: 'uppercase', maxWidth: '10ch', lineHeight: .88 } }, 'Hard Graft Online'),
        h('p.lede', 'One day soon, the fighter you built in the story will walk into a shared town full of real players. Online arrives with the 3D version of Hard Graft. It isn\u2019t playable yet, and this page will be the first to tell you when it is.'),
        h('div.online-actions', joinButton(), h('a.btn', { href: '/community/c/multiplayer' }, 'Talk about online')),
      ),
    ),
    h('section.sec', { 'aria-labelledby': 'planned-title' }, h('div.wrap',
      h('div.sec-head', h('h2.h-sec', { id: 'planned-title' }, 'What\u2019s planned'), h('p.muted', 'Here\u2019s what we\u2019re aiming for. Some of it may change as we build it.')),
      h('div.features', ONLINE_FEATURES.map((f) => h('article.feature', h('h3', f.title), h('p', f.body)))),
    )),
    h('section.sec', { 'aria-labelledby': 'status-title' }, h('div.wrap.split',
      h('div', h('h2.h-sub', { id: 'status-title' }, 'Server status')),
      h('div',
        h('p.lede', ONLINE_LIVE ? 'Servers are up.' : 'There are no Hard Graft Online servers yet.'),
        h('p.muted', 'When they go live, you\u2019ll find server status, your character, your crew and the leaderboards right here. In the meantime, tell us what you want from online on the Multiplayer board.'),
      ),
    )),
  );
  return { el, meta: { title: 'Hard Graft Online', description: 'Hard Graft Online is on its way: shared towns on our own servers, the fighter from your story, real players and crews.', image: '/img/street-2-1672.webp' } };
}
