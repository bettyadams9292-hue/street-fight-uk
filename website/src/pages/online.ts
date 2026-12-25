/** Hard Graft Online: the future multiplayer mode. A teaser now, built to grow into the online portal. */
import { EARLY_ACCESS, ONLINE_LIVE, RELEASE } from '../config.js';
import { ONLINE_FEATURES } from '../data/content.js';
import { fighterImg, streetBg } from '../lib/img.js';
import { h } from '../lib/dom.js';
import type { Page } from '../lib/router.js';
import { clockPanel } from './countdown.js';
import { joinButton } from './shared.js';

export function onlinePage(): Page {
  const el = h('div',
    h('section.online-band', { style: { minHeight: '100svh' }, 'aria-labelledby': 'online-h1' },
      h('div.bg', { style: { backgroundImage: streetBg(2) }, 'aria-hidden': 'true' }),
      fighterImg(1, '30vw', { class: 'fig b', 'aria-hidden': 'true' }),
      fighterImg(3, '40vw', { class: 'fig', 'aria-hidden': 'true', loading: 'eager' }),
      h('div.wrap', { style: { paddingTop: 'calc(var(--nav-h) + 40px)' } },
        h('span.stamp', ONLINE_LIVE ? 'Servers live' : 'On its way'),
        h('h1', { id: 'online-h1', style: { fontSize: 'clamp(var(--t-3xl), 8vw, 7rem)', fontWeight: 900, textTransform: 'uppercase', maxWidth: '10ch', lineHeight: .88 } }, 'Hard Graft Online'),
        h('p.lede', 'At the moment everybody in Brack is somebody we made up. That’s going to change. Online’s part of the full Hard Graft. You can’t play it yet, and this page will say so the minute you can.'),
        h('div.online-actions', joinButton(), h('a.btn', { href: '/community/c/multiplayer' }, 'Talk about online')),
      ),
    ),
    h('div.wrap.cd-slot', clockPanel({ title: 'First, the doors', line: `Early access to the full game opens on ${EARLY_ACCESS.day}, and the finished one’s out ${RELEASE}. We’ll tell you nearer the time when the servers go on.` })),
    h('section.sec', { 'aria-labelledby': 'planned-title' }, h('div.wrap',
      h('div.sec-head', h('h2.h-sec', { id: 'planned-title' }, 'What we’re building'), h('p.muted', 'None of it’s finished and some of it’ll change. This is where we’re headed.')),
      h('div.features', ONLINE_FEATURES.map((f) => h('article.feature', h('h3', f.title), h('p', f.body)))),
    )),
    h('section.sec', { 'aria-labelledby': 'status-title' }, h('div.wrap.split',
      h('div', h('h2.h-sub', { id: 'status-title' }, 'Server status')),
      h('div',
        h('p.lede', ONLINE_LIVE ? 'Servers are up.' : 'Nothing’s switched on yet.'),
        h('p.muted', 'There aren’t any servers to be up or down. When there are, this’ll say which. Until then, come and argue about how it should work on the Multiplayer board.'),
      ),
    )),
  );
  return { el, meta: { title: 'Hard Graft Online', description: 'Same Brack, except the other people in it are real. Hard Graft Online comes with the full game. Early access opens 15 October 2027.', image: '/img/street-2-1672.webp' } };
}
