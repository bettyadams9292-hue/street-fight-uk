/**
 * /phone: the CaliPhone. What it is and why it's in the game, the phone itself to tap through, and every app on it
 * (the game's own list, nothing made up), grouped the way the game hands them out.
 */
import { h, icon } from '../lib/dom.js';
import type { Page } from '../lib/router.js';
import { pageHead, playButton } from './shared.js';
import { appIcon, PHONE_APPS, phoneShowcase, type PhoneApp } from './phoneShow.js';

const USES: { icon: string; title: string; body: string }[] = [
  { icon: 'mapPin', title: 'Getting about', body: 'Maps knows the way to every door in Brack. Run it, drive it, or let a Duber take you and keep your trainers clean.' },
  { icon: 'fist', title: 'Work and trouble', body: 'Jobs has the clock on whatever you’ve promised to do. Heat tells you which streets to stay off tonight.' },
  { icon: 'coins', title: 'Your money', body: 'The bank app shows you where it all went. Business shows you what’s sat in the tills, waiting for you or whoever gets there first.' },
  { icon: 'people', title: 'You and your crew', body: 'Crew’s where you find out who’s walking with you. Me is you, in numbers. CaliHome’s for the sofa.' },
];

const GROUPS: { id: PhoneApp['group']; title: string; body: string }[] = [
  { id: 'phone', title: 'On every phone', body: 'You’re stuck with these.' },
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
        h('p.lede', { style: { marginTop: '24px' } }, 'Mo wants to know if you’ve eaten. A lad you did a job for has got another one. The bank’s got your balance, if you’re feeling brave. It all comes through on this.'),
        h('p.muted', 'Press P, tap the phone button or click the right stick on a controller, and it’s out of your pocket. Not in the middle of a fight, though. Have some manners.'),
        h('ul.pa-uses', USES.map((u) => h('li', h('span.pa-ic', icon(u.icon, 20)), h('div', h('b', u.title), h('p', u.body)))))),
      phone)),
    h('section.sec.pa-apps', { 'aria-labelledby': 'apps-title' }, h('div.wrap',
      h('h2.h-sec', { id: 'apps-title' }, 'Go through it'),
      h('p.lede', { style: { marginTop: '20px', maxWidth: '62ch' } }, `There are ${PHONE_APPS.length} apps in the game and they’re all here. Tap one and it’ll open on the phone.`),
      h('div.pa-groups', GROUPS.map((g) => h('div.pa-group',
        h('h3', g.title), h('p.muted', g.body),
        h('ul.pa-list', PHONE_APPS.filter((a) => a.group === g.id).map(row))))))),
    h('section.sec.pa-spliff', { 'aria-labelledby': 'spliff-title' }, h('div.wrap.pa-spliff-in',
      h('img', { src: '/img/brand/spliffify-mark-192.webp', alt: '', width: 96, height: 96, loading: 'lazy' }),
      h('div',
        h('h2.h-sec', { id: 'spliff-title' }, 'Put some music on'),
        h('p.lede', { style: { marginTop: '20px' } }, 'Kilowatt’s on CaliLabs FM, day and night, and he’s got opinions. If you’d rather he didn’t, every song’s on Spliffify to play when you like.'),
        h('p.muted', 'You’ll want CaliPods in to listen while you’re out. You can play the lot on here for nothing.'),
        h('div.controls-row', { style: { marginTop: '24px' } }, h('a.btn.red', { href: '/music' }, 'Open Spliffify'), playButton())))),
  );
  return { el, meta: { title: 'The CaliPhone', description: 'The phone in your fighter’s pocket, and every app on it. Mo’s texted. So has somebody you’d rather hadn’t.' } };
}
