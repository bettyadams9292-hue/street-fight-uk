/**
 * /phone: the CaliPhone. What it is and why it's in the game, the phone itself to tap through, and every app on it
 * (the game's own list, nothing made up), grouped the way the game hands them out.
 */
import { h, icon } from '../lib/dom.js';
import type { Page } from '../lib/router.js';
import { pageHead, playButton } from './shared.js';
import { appIcon, PHONE_APPS, phoneShowcase, type PhoneApp } from './phoneShow.js';

const USES: { icon: string; title: string; body: string }[] = [
  { icon: 'mapPin', title: 'Getting about', body: 'Maps shows the whole town and draws your route to the door. From any place you can run there, drive your own car or book a Duber cab.' },
  { icon: 'fist', title: 'Work and trouble', body: 'Jobs keeps the job you’re on and its clock. Heat tells you how hot it is for you on every street. Messages has news from Mo and the town.' },
  { icon: 'coins', title: 'Your money', body: 'Your bank’s own app shows your balance and statement. Business shows how your leases are doing and what’s waiting in each till.' },
  { icon: 'people', title: 'You and your crew', body: 'Me has your stats and buffs. Crew picks who follows you. CaliHome moves your furniture about when you’re at home.' },
];

const GROUPS: { id: PhoneApp['group']; title: string; body: string }[] = [
  { id: 'phone', title: 'On every phone', body: 'These come with the phone and can’t be taken off.' },
  { id: 'store', title: 'From CaliStore', body: 'Free to download. A new phone already has Duber, Jobs and Crew; get the rest when you need them. Hold an app on the home screen to take it off again.' },
  { id: 'bank', title: 'Your bank', body: 'Pick Califax or Lloyd’s THC in CaliStore and your bank’s own app appears, in its own colours.' },
];

export function phonePage(): Page {
  const phone = phoneShowcase({ interactive: true });
  const row = (a: PhoneApp) => h('li',
    h('button.pa-row', { type: 'button', on: { click: () => { phone.openApp?.(a.name); phone.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }); } } },
      appIcon(a, 34),
      h('span.pa-text', h('b', a.name, a.starter ? h('small', 'On a new phone') : null), h('span', a.line))));
  const el = h('div.phone-page',
    pageHead('The CaliPhone', 'Your fighter’s phone is how you find your way round Brack, keep up with your work and keep an eye on your money. Most of what you do between fights happens on it.', 3),
    h('section.sec.phone-sec', { 'aria-labelledby': 'try-title' }, h('div.wrap.phone-grid',
      h('div',
        h('h2.h-sec', { id: 'try-title' }, 'What it’s for'),
        h('p.lede', { style: { marginTop: '24px' } }, 'There’s no menu of screens to dig through. When you want to get somewhere, check a job or see who’s with you, you take your phone out, the same as you would in real life.'),
        h('p.muted', 'Press P, tap the phone button, or click the right stick on a controller. It slides up out of your pocket and you carry on from there. You can’t use it in the middle of a fight.'),
        h('ul.pa-uses', USES.map((u) => h('li', h('span.pa-ic', icon(u.icon, 20)), h('div', h('b', u.title), h('p', u.body)))))),
      phone)),
    h('section.sec.pa-apps', { 'aria-labelledby': 'apps-title' }, h('div.wrap',
      h('h2.h-sec', { id: 'apps-title' }, 'Every app on it'),
      h('p.lede', { style: { marginTop: '20px', maxWidth: '62ch' } }, `These are the ${PHONE_APPS.length} apps in the game, and nothing else. Tap one to open it on the phone.`),
      h('div.pa-groups', GROUPS.map((g) => h('div.pa-group',
        h('h3', g.title), h('p.muted', g.body),
        h('ul.pa-list', PHONE_APPS.filter((a) => a.group === g.id).map(row))))))),
    h('section.sec.pa-spliff', { 'aria-labelledby': 'spliff-title' }, h('div.wrap.pa-spliff-in',
      h('img', { src: '/img/brand/spliffify-mark-192.webp', alt: '', width: 96, height: 96, loading: 'lazy' }),
      h('div',
        h('h2.h-sec', { id: 'spliff-title' }, 'Music is on Spliffify'),
        h('p.lede', { style: { marginTop: '20px' } }, 'Spliffify is the phone’s music app. CaliLabs FM, the town’s radio station, plays live inside it, with Kilowatt on the mic, and every song is there to play whenever you want.'),
        h('p.muted', 'Wear your CaliPods to listen while you’re out. The same songs are on Spliffify here on the website.'),
        h('div.controls-row', { style: { marginTop: '24px' } }, h('a.btn.red', { href: '/music' }, 'Open Spliffify'), playButton())))),
  );
  return { el, meta: { title: 'The CaliPhone', description: 'Your fighter’s phone in Hard Graft: what it’s for, and every app on it, from Maps and Duber to Spliffify with CaliLabs FM inside.' } };
}
