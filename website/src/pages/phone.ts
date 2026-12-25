/**
 * /phone: the CaliPhone. What it is and why it's in the game, the phone itself to tap through, and every app on it
 * (the game's own list, nothing made up), grouped the way the game hands them out.
 */
import { h, icon } from '../lib/dom.js';
import type { Page } from '../lib/router.js';
import { ledger, pageHead, playButton } from './shared.js';
import { appIcon, PHONE_APPS, phoneShowcase, type PhoneApp } from './phoneShow.js';

const USES: { icon: string; title: string; body: string }[] = [
  { icon: 'mapPin', title: 'Getting about', body: 'Maps has the way to every door in Brack. Run there, drive there or call a Duber off the same screen.' },
  { icon: 'fist', title: 'Work and trouble', body: 'Jobs keeps the clock on whatever you’ve agreed to. Heat shows you where the police are looking for you, and where the locals have gone off you.' },
  { icon: 'coins', title: 'Your money', body: 'Your bank’s app has the balance and where it all went. If you own the chippy, Business tells you what’s in the till.' },
  { icon: 'people', title: 'You and your crew', body: 'Check who’s with you and what state they’re in. Me has your own numbers. CaliHome moves the sofa.' },
];

const GROUPS: { id: PhoneApp['group']; title: string; body: string }[] = [
  { id: 'phone', title: 'On every phone', body: 'These come with it, and you can’t delete them.' },
  { id: 'store', title: 'From CaliStore', body: 'All free. Duber, Jobs and Crew are on there already, and the rest are waiting when you need them. Hold one down on the home screen to get rid of it.' },
  { id: 'bank', title: 'Your bank', body: 'Califax or Lloyd’s THC. Choose in CaliStore and their app turns up. Neither of them’s your friend.' },
];

export function phonePage(): Page {
  const phone = phoneShowcase({ interactive: true });
  const row = (a: PhoneApp) => h('li',
    h('button.pa-row', { type: 'button', on: { click: () => { phone.openApp?.(a.name); phone.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }); } } },
      appIcon(a, 34),
      h('span.pa-text', h('b', a.name, a.starter ? h('small', 'On a new phone') : null), h('span', a.line))));
  const el = h('div.phone-page',
    pageHead('The CaliPhone', 'Everybody who’s after you has got the number.', 3),
    h('section.sec.phone-sec', { 'aria-labelledby': 'try-title' }, h('div.wrap.phone-grid',
      h('div',
        h('h2.h-sec', { id: 'try-title' }, 'It never stops'),
        h('p.lede', { style: { marginTop: '24px' } }, 'Mo wants to know if you’ve eaten. Somebody you did one favour for has thought of another. You did this to yourself when you gave them the number.'),
        h('p.muted', 'In the game, press P, tap the phone button or click the right stick to get it out. It stays in your pocket during a fight.'),
        h('ul.pa-uses', USES.map((u) => h('li', h('span.pa-ic', icon(u.icon, 20)), h('div', h('b', u.title), h('p', u.body)))))),
      phone)),
    h('section.sec.pa-apps', { 'aria-labelledby': 'apps-title' }, h('div.wrap',
      h('h2.h-sec', { id: 'apps-title' }, 'Have a nose'),
      h('p.lede', { style: { marginTop: '20px', maxWidth: '62ch' } }, `All ${PHONE_APPS.length} apps work here the way they do in the game. Tap one to open it.`),
      h('div.pa-groups', GROUPS.map((g) => ledger([h('h3.lg-name', g.title), h('p.muted', g.body)],
        h('ul.pa-list', PHONE_APPS.filter((a) => a.group === g.id).map(row)), '.part'))))),
    h('section.sec.pa-spliff', { 'aria-labelledby': 'spliff-title' }, h('div.wrap.pa-spliff-in',
      h('img', { src: '/img/brand/spliffify-mark-192.webp', alt: '', width: 96, height: 96, loading: 'lazy' }),
      h('div',
        h('h2.h-sec', { id: 'spliff-title' }, 'Put some music on'),
        h('p.lede', { style: { marginTop: '20px' } }, 'CaliLabs FM is on day and night, with Kilowatt talking between the records. Some of what he says is about you. The songs are all on Spliffify if you’d rather not hear it.'),
        h('p.muted', 'In the game you’ll need CaliPods to listen while you’re out. On here you can play the lot now.'),
        h('div.controls-row', { style: { marginTop: '24px' } }, h('a.btn.red', { href: '/music' }, 'Open Spliffify'), playButton())))),
  );
  return { el, meta: { title: 'The CaliPhone', description: 'The phone your fighter carries in Hard Graft, with every app on it. Tap through it here. Mo’s already texted.' } };
}
