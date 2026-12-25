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
  { name: 'Duber', icon: 'car_hatch', group: 'store', starter: true, line: 'He’s outside. He’s always outside.', does: ['Every cab stop in town, with the fare before you book', 'Home’s free, whatever state you’re in', 'Miles and fare on every trip'] },
  { name: 'Jobs', icon: 'target_skull', group: 'store', starter: true, line: 'Somebody needs something doing.', does: ['The job you’re on, and how long you’ve got left', 'The way there', 'Which contacts trust you, and which don’t yet'] },
  { name: 'Crew', icon: 'crew', group: 'store', starter: true, line: 'Who’s with you, and who’s “got a thing”.', does: ['Pick who walks with you', 'Their health, level and gear', 'Send somebody home before they fall over'] },
  { name: 'Heat', icon: 'police', group: 'store', line: 'How badly you’re wanted, and where.', does: ['Police, locals and gang heat in every district', 'What they call you round there', 'Rumours of stashes nobody’s found'] },
  { name: 'Spliffify', icon: 'spliffify', logo: '/img/brand/spliffify-mark-192.webp', group: 'store', line: 'Your music, and CaliLabs FM live.', does: ['CaliLabs FM with Kilowatt on the mic', 'Every song, whenever you want it', 'Favourites, shuffle and repeat'] },
  { name: 'CaliHome', icon: 'house', group: 'store', line: 'For when the sofa’s in the wrong place.', does: ['Move and turn any piece', 'Store it or sell it', 'Only works when you’re at home'] },
  { name: 'Business', icon: 'briefcase', group: 'store', line: 'Leases going, and what’s in your tills.', does: ['What’s up for lease, district by district', 'What’s sat in each till, waiting for you', 'Staff, CCTV and selling up'] },
  { name: 'Califax', icon: 'coins', logo: '/art/banks/califax.webp', tint: '#01196e', group: 'bank', line: 'Your bank’s own app: Califax or Lloyd’s THC.', does: ['What you’ve got, and where it went', 'Bail money you owe your crew', 'Pick your bank in CaliStore'] },
  { name: 'Me', icon: 'fist', group: 'phone', line: 'You, in numbers.', does: ['Your level and every stat', 'What your coat’s doing for you', 'How far you’ve got'] },
  { name: 'Photos', icon: 'map_2', group: 'phone', line: 'The town on a good day.', does: ['Pictures of Brack', 'Set any of them as your wallpaper'] },
  { name: 'CaliLabs', icon: 'cali_labs', group: 'phone', line: 'CaliPods, a hi-fi and a case for this thing.', does: ['CaliPods, so you can listen while you’re out', 'A hi-fi for the house', 'Cases that colour your phone'] },
  { name: 'Settings', icon: 'gear', group: 'phone', line: 'The boring one. You’ll need it.', does: ['Wallpaper, brightness and Airplane Mode', 'Your CaliPods over Bluetooth', 'The game’s own settings'] },
  // The dock, as in the game.
  { name: 'Messages', icon: 'bell', group: 'phone', line: 'Mo, mostly.', does: ['Advice from your cousin, asked for or not', 'News when something changes in town', 'A nudge when you’ve not eaten'] },
  { name: 'Maps', icon: 'map', group: 'phone', line: 'Every street, and the way to every door.', does: ['The whole town, district by district', 'Directions drawn to the door', 'Run there, drive or get a cab'] },
  { name: 'Surf', icon: 'search', group: 'phone', line: 'Brack’s corner of the internet.', does: ['GraftWiki, for when you’re stuck', 'Wrongmove’s houses, for when you’re dreaming', 'The Brack Evening Echo, for when you’re in it'] },
  { name: 'CaliStore', icon: 'download', group: 'phone', line: 'More apps. You know how this works.', does: ['Get apps as you need them', 'Pick your bank', 'Room on the phone for every one'] },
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
    live ? h('p.cp-tip', 'Go on, have a nose. Tap an app') : null) as HTMLElement & { openApp?: (name: string) => void };
  if (live) wrap.openApp = (name) => { const a = PHONE_APPS.find((x) => x.name === name); if (a) open(a); };
  return wrap;
}
