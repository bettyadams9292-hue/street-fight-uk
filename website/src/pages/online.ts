/** Hard Graft Online: the future multiplayer mode. A teaser now, built to grow into the online portal. */
import { EARLY_ACCESS, ONLINE_LIVE, RELEASE } from '../config.js';
import { ONLINE_FEATURES } from '../data/content.js';
import { fighterImg, streetBg } from '../lib/img.js';
import { h } from '../lib/dom.js';
import { rain } from '../lib/painting.js';
import type { Page } from '../lib/router.js';
import { clockPanel } from './countdown.js';
import { entryList, joinButton } from './shared.js';

export function onlinePage(): Page {
  const el = h('div',
    h('section.online-band', { style: { minHeight: '100svh' }, 'aria-labelledby': 'online-h1' },
      h('div.ob-bg', { 'aria-hidden': 'true' }, h('div.bg', { style: { backgroundImage: streetBg(2) } })),
      h('div.ob-fig.back', { 'aria-hidden': 'true' }, fighterImg(1, '30vw', { class: 'fig b' })),
      h('div.ob-fig', { 'aria-hidden': 'true' }, fighterImg(3, '40vw', { class: 'fig', loading: 'eager' })),
      rain(),
      h('div.wrap', { style: { paddingTop: 'calc(var(--nav-h) + 40px)' } },
        h('span.stamp', ONLINE_LIVE ? 'Servers live' : 'On its way'),
        h('h1', { id: 'online-h1', style: { fontSize: 'clamp(var(--t-3xl), 8vw, 7rem)', fontWeight: 900, textTransform: 'uppercase', maxWidth: '10ch', lineHeight: .88 } }, 'Hard Graft Online'),
        h('p.lede', 'At the moment everybody in Brack is somebody we made up. That’s going to change. Online play comes with the full game.'),
        h('div.online-actions', joinButton(), h('a.btn', { href: '/community/c/multiplayer' }, 'Talk about online')),
      ),
    ),
    h('div.wrap.cd-slot', clockPanel({ title: 'Early access', line: `The full game opens in early access on ${EARLY_ACCESS.day}, with the full release in ${RELEASE}. We’ll announce when the servers open.` })),
    h('section.sec', { 'aria-labelledby': 'planned-title' }, h('div.wrap',
      h('div.sec-head', h('h2.h-sec', { id: 'planned-title' }, 'How it’ll work'), h('p.muted', 'These are plans. We’re still building it, and some of it will change.')),
      entryList(ONLINE_FEATURES),
    )),
    h('section.sec', { 'aria-labelledby': 'status-title' }, h('div.wrap.split',
      h('div', h('h2.h-sub', { id: 'status-title' }, 'Server status')),
      h('div',
        h('p.lede', ONLINE_LIVE ? 'Servers are up.' : 'Nothing’s switched on yet.'),
        h('p.muted', 'You’ll be able to check here once there are servers to check. If you’ve got an opinion on how online should work, the Multiplayer board’s the place for it.'),
      ),
    )),
  );
  return { el, meta: { title: 'Hard Graft Online', description: 'The lad squaring up to you outside Weatherspoons could be sat at home in Leeds. Hard Graft Online comes with the full game. Early access opens 15 October 2027.', image: '/img/street-2-1672.webp' } };
}
