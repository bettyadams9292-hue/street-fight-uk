/**
 * The CaliPhone, as it is in the game: every app on it and nothing that isn't (the game's list is
 * src/progress/phoneApps.ts, plus the bank app you get by picking a bank). Shown still on the homepage and the game
 * page; on /phone it can be tapped, and an app opens a page saying what it does.
 */
import { h, icon } from '../lib/dom.js';

export type AppGroup = 'phone' | 'store' | 'bank';

export interface PhoneApp {
  name: string;
  icon: string;
  logo?: string;
  tint?: string;
  group: AppGroup;
  /** A new phone comes with it (the store apps Duber, Jobs and Crew). */
  starter?: true;
  line: string;
  does: string[];
}

export const PHONE_APPS: PhoneApp[] = [
  { name: 'Duber', icon: 'car_hatch', group: 'store', starter: true, line: 'A cab to your door, on the meter.', does: ['Every cab stop in town, with the fare before you book', 'Home for free, any time', 'Miles and fare on every trip'] },
  { name: 'Jobs', icon: 'target_skull', group: 'store', starter: true, line: 'Work from people who need things doing.', does: ['The job you’re on, and how long you’ve got', 'Directions straight to it', 'Your standing with each contact'] },
  { name: 'Crew', icon: 'crew', group: 'store', starter: true, line: 'Who’s with you, and who’s at home.', does: ['Pick who follows you', 'Their health, level and gear', 'Send someone home to rest'] },
  { name: 'Heat', icon: 'police', group: 'store', line: 'How hot it is for you, street by street.', does: ['Police, locals and gang heat in every district', 'Your name, district by district', 'Rumours of stashes you haven’t found'] },
  { name: 'Spliffify', icon: 'spliffify', logo: '/img/brand/spliffify-mark-192.webp', group: 'store', line: 'Your music, and CaliLabs FM live.', does: ['CaliLabs FM, the town’s radio station, live inside it', 'Every song on demand', 'Favourites, shuffle and repeat'] },
  { name: 'CaliHome', icon: 'house', group: 'store', line: 'Move your furniture about from your phone.', does: ['Move and turn any piece', 'Store or sell what you don’t want', 'Works when you’re at home'] },
  { name: 'Business', icon: 'briefcase', group: 'store', line: 'Leases up for grabs, and how yours are doing.', does: ['Businesses to lease, district by district', 'What’s in each till', 'Staff, CCTV and selling up'] },
  { name: 'Califax', icon: 'coins', logo: '/art/banks/califax.webp', tint: '#01196e', group: 'bank', line: 'Your bank’s own app: Califax or Lloyd’s THC.', does: ['Your balance and statement', 'Bail money you owe your crew', 'Pick your bank in CaliStore'] },
  { name: 'Me', icon: 'fist', group: 'phone', line: 'Your fighter: stats, buffs and progress.', does: ['Your level and every stat', 'Buffs from what you’re wearing', 'Your progress so far'] },
  { name: 'Photos', icon: 'map_2', group: 'phone', line: 'Your pictures, and your wallpaper.', does: ['Pictures of the town', 'Set any of them as your wallpaper'] },
  { name: 'CaliLabs', icon: 'cali_labs', group: 'phone', line: 'CaliPods, the hi-fi and cases, delivered.', does: ['CaliPods, to listen anywhere', 'A hi-fi for your house', 'Cases that colour your phone'] },
  { name: 'Settings', icon: 'gear', group: 'phone', line: 'Your phone, and the game.', does: ['Wallpaper, brightness and Airplane Mode', 'Your CaliPods over Bluetooth', 'The game’s own settings'] },
  // The dock, as in the game.
  { name: 'Messages', icon: 'bell', group: 'phone', line: 'Texts from Mo, and what’s been happening.', does: ['Tips from your cousin', 'News when something changes in town', 'Nudges when you’re hungry or tired'] },
  { name: 'Maps', icon: 'map', group: 'phone', line: 'Every street, every shop, and how to get there.', does: ['The whole town, district by district', 'Directions drawn to the door', 'Run there, drive or book a cab'] },
  { name: 'Surf', icon: 'search', group: 'phone', line: 'The web, with the town’s own websites.', does: ['GraftWiki, the guide to everything', 'Wrongmove’s houses for sale', 'The Brack Evening Echo, written about you'] },
  { name: 'CaliStore', icon: 'download', group: 'phone', line: 'Apps for your CaliLabs phone.', does: ['Download apps as you need them', 'Pick your bank', 'Room on the phone for every app'] },
];

const DOCK = 4;

export const appIcon = (a: PhoneApp, size = 40) => h('span.cp-icon', { style: a.tint ? { background: a.tint } : {} },
  h('img', { src: a.logo ?? `/icons/hg/${a.icon}.webp`, alt: '', width: size, height: size, loading: 'lazy' }));

/**
 * The phone. Still, it's a picture of the home screen. Interactive, each app opens a page saying what it does;
 * `onOpen` hears which.
 */
export function phoneShowcase(opts: { interactive?: boolean } = {}): HTMLElement & { openApp?: (name: string) => void } {
  const live = !!opts.interactive;
  const screen = h('div.cp-screen');
  const status = () => h('div.cp-status', h('span', '08:00'), h('span.cp-cam', { 'aria-hidden': 'true' }), h('span', '5G'));
  const tile = (a: PhoneApp) => live
    ? h('button.cp-app', { type: 'button', on: { click: () => open(a) } }, appIcon(a), h('span', a.name))
    : h('div.cp-app', appIcon(a), h('span', a.name));
  const main = PHONE_APPS.slice(0, -DOCK), dock = PHONE_APPS.slice(-DOCK);
  const home = () => screen.replaceChildren(
    status(),
    h('div.cp-clock', h('b', '08:00'), h('span', 'Monday, Tanner Road')),
    h('div.cp-grid', main.map(tile)),
    h('div.cp-dock', dock.map(tile)));
  const open = (a: PhoneApp) => screen.replaceChildren(
    status(),
    h('div.cp-page',
      h('button.cp-back', { type: 'button', on: { click: home } }, icon('back', 16), 'Home'),
      h('div.cp-page-head', appIcon(a), h('div', h('b', a.name), h('span', a.line))),
      h('ul', a.does.map((t) => h('li', icon('check', 16), t)))));
  home();
  const wrap = h('div.cp-wrap',
    h('div.cp-phone', live
      ? { role: 'group', 'aria-label': 'The CaliPhone. Tap an app to see what it does.' }
      : { role: 'img', 'aria-label': 'The CaliPhone’s home screen, with every app in the game' }, screen),
    live ? h('p.cp-tip', 'Tap an app to see what it does') : null) as HTMLElement & { openApp?: (name: string) => void };
  if (live) wrap.openApp = (name) => { const a = PHONE_APPS.find((x) => x.name === name); if (a) open(a); };
  return wrap;
}
