/**
 * The CaliPhone, as it is in the game: the home screen with its apps (the game's own painted icons), and a tap on
 * any app opens a page saying what it does. Words from the game's app listings (src/progress/phoneApps.ts).
 */
import { h, icon } from '../lib/dom.js';

interface App { name: string; icon: string; logo?: string; tint?: string; line: string; does: string[] }

const APPS: App[] = [
  { name: 'Maps', icon: 'map', line: 'Every street, every shop, and how to get there.', does: ['The whole town, district by district', 'Directions drawn to the door', 'Run there, drive or book a cab from any place'] },
  { name: 'Messages', icon: 'bell', line: 'Texts from Mo, and what’s been happening.', does: ['Tips from your cousin', 'News when something changes in town', 'Reminders when you’re hungry or tired'] },
  { name: 'Duber', icon: 'car_hatch', line: 'A cab to your door, on the meter.', does: ['Every cab stop in town, with the fare first', 'Home for free, any time', 'No trouble on the way'] },
  { name: 'Jobs', icon: 'target_skull', line: 'Work from people who need things doing.', does: ['The job you’re on and how long you’ve got', 'Directions straight to it', 'Your standing with each contact'] },
  { name: 'Crew', icon: 'crew', line: 'Who’s with you, and who’s at home.', does: ['Pick who follows you', 'Their health, level and gear', 'Send someone home to rest'] },
  { name: 'Heat', icon: 'police', line: 'How hot it is for you, street by street.', does: ['Police, locals and gangs in every district', 'Your name, district by district', 'Rumours of hidden stashes'] },
  { name: 'CaliLabs FM', icon: 'calilabs_fm', line: 'The station live, and your own music.', does: ['Kilowatt live on the mic', 'Every song on demand', 'Wear CaliPods to listen anywhere'] },
  { name: 'Califax', icon: 'coins', logo: '/art/banks/califax.webp', tint: '#01196e', line: 'Your bank, in your pocket.', does: ['Your balance and statement', 'Choose Califax or Lloyd’s THC', 'See what you owe your crew'] },
  { name: 'CaliHome', icon: 'house', line: 'Move your furniture about from your phone.', does: ['Move and turn any piece', 'Store or sell what you don’t want', 'The room you’re in opens first'] },
  { name: 'Business', icon: 'briefcase', line: 'Leases up for grabs, and how yours are doing.', does: ['Businesses to lease in each district', 'What’s in each till', 'Staff, CCTV and selling up'] },
  { name: 'Surf', icon: 'search', line: 'The town’s own websites.', does: ['GraftWiki, the guide to everything', 'Wrongmove’s houses for sale', 'The Brack Evening Echo, written about you'] },
  { name: 'CaliStore', icon: 'download', line: 'Apps for your CaliLabs phone.', does: ['Download new apps as you go', 'Pick your bank', 'Room for every app'] },
  { name: 'Me', icon: 'fist', line: 'Your fighter: stats, buffs and progress.', does: ['Your level and every stat', 'Buffs from what you’re wearing', 'How far through the story you are'] },
  { name: 'Photos', icon: 'map_2', line: 'Your pictures, and your wallpaper.', does: ['Pictures of the town', 'Set any of them as your wallpaper'] },
  { name: 'CaliLabs', icon: 'cali_labs', line: 'CaliPods, the hi-fi and cases, delivered.', does: ['CaliPods for music on the go', 'A hi-fi for your house', 'Cases that change your phone’s colour'] },
  { name: 'Settings', icon: 'gear', line: 'Your phone, and the game.', does: ['Wallpaper, brightness and Airplane Mode', 'Sound, controls and graphics', 'Tutorial hints on or off'] },
];

const appIcon = (a: App) => h('span.cp-icon', { style: a.tint ? { background: a.tint } : {} },
  h('img', { src: a.logo ?? `/icons/hg/${a.icon}.webp`, alt: '', width: 40, height: 40, loading: 'lazy' }));

export function phoneShowcase(): HTMLElement {
  const screen = h('div.cp-screen');
  const home = () => screen.replaceChildren(
    h('div.cp-status', h('span', '08:00'), h('span.cp-cam', { 'aria-hidden': 'true' }), h('span', '5G')),
    h('div.cp-clock', h('b', '08:00'), h('span', 'Monday, Tanner Road')),
    h('div.cp-grid', APPS.map((a) => h('button.cp-app', { type: 'button', on: { click: () => open(a) } }, appIcon(a), h('span', a.name)))));
  const open = (a: App) => screen.replaceChildren(
    h('div.cp-status', h('span', '08:00'), h('span.cp-cam', { 'aria-hidden': 'true' }), h('span', '5G')),
    h('div.cp-page',
      h('button.cp-back', { type: 'button', on: { click: home } }, icon('back', 16), 'Home'),
      h('div.cp-page-head', appIcon(a), h('div', h('b', a.name), h('span', a.line))),
      h('ul', a.does.map((t) => h('li', icon('check', 16), t)))));
  home();
  return h('div.cp-wrap',
    h('div.cp-phone', { 'aria-label': 'The CaliPhone. Tap an app to see what it does.' }, screen),
    h('p.cp-tip', 'Tap an app to see what it does'));
}
