/**
 * The phone's apps: which come with it, which you get from CaliStore, and which you've installed (`save.phone`).
 *
 * System apps (Messages, Maps, Surf, CaliStore, Settings, Me) are always on the phone. The rest are installed from
 * CaliStore and can be taken off again (hold an icon on the home screen). A new phone comes with Duber, Jobs and
 * Crew; a save from before the store had every app, so it keeps every app. Bank apps are the bank you picked
 * (`save.bank`, money/banking.ts), not this list.
 */
import type { Progress } from './Progress';

export type AppKey =
  | 'messages' | 'map' | 'browser' | 'store' | 'settings' | 'me'
  | 'cabs' | 'jobs' | 'crew' | 'heat' | 'radio' | 'house' | 'firms';

export interface AppInfo {
  id: AppKey;
  name: string;
  /** Painted icon in public/icons/hg. */
  icon: string;
  /** Comes with the phone and can't be taken off. */
  system?: true;
  /** Who made it, how big, what kind (CaliStore's listing). */
  dev: string;
  category: string;
  sizeMb: number;
  rating: number;
  ratings: string;
  /** One line under its name in the store. */
  tagline: string;
  /** The listing's description and what it does. */
  about: string;
  does: string[];
}

export const APPS: readonly AppInfo[] = [
  { id: 'messages', name: 'Messages', icon: 'bell', system: true, dev: 'CaliLabs', category: 'Social', sizeMb: 0, rating: 4.4, ratings: '2.1M', tagline: 'Texts from Mo, and what’s been happening.', about: '', does: [] },
  { id: 'map', name: 'Maps', icon: 'map', system: true, dev: 'CaliLabs', category: 'Navigation', sizeMb: 0, rating: 4.2, ratings: '1.8M', tagline: 'Every street, every shop, and how to get there.', about: '', does: [] },
  { id: 'browser', name: 'Surf', icon: 'search', system: true, dev: 'CaliLabs', category: 'Utilities', sizeMb: 0, rating: 4.5, ratings: '3.0M', tagline: 'The web, in your pocket.', about: '', does: [] },
  { id: 'store', name: 'CaliStore', icon: 'download', system: true, dev: 'CaliLabs', category: 'Utilities', sizeMb: 0, rating: 4.6, ratings: '3.0M', tagline: 'Apps for your CaliLabs phone.', about: '', does: [] },
  { id: 'settings', name: 'Settings', icon: 'gear', system: true, dev: 'CaliLabs', category: 'Utilities', sizeMb: 0, rating: 4.0, ratings: '900K', tagline: 'Sound, picture, controls.', about: '', does: [] },
  { id: 'me', name: 'Me', icon: 'fist', system: true, dev: 'CaliLabs', category: 'Health & fitness', sizeMb: 0, rating: 4.3, ratings: '1.2M', tagline: 'Your fighter: stats, buffs, progress.', about: '', does: [] },
  {
    id: 'cabs', name: 'Duber', icon: 'car_hatch', dev: 'Duber Technologies', category: 'Travel', sizeMb: 61, rating: 4.1, ratings: '412K',
    tagline: 'A cab to your door, on the meter.',
    about: 'Tap where you’re going and a Duber picks you up. Fares are on the meter from where you stand, and home is always on us.',
    does: ['Every cab stop in town, with the fare before you book', 'Home for free, any time', 'Miles and fare on every trip'],
  },
  {
    id: 'jobs', name: 'Jobs', icon: 'target_skull', dev: 'Graft Ltd', category: 'Business', sizeMb: 24, rating: 4.3, ratings: '88K',
    tagline: 'Work from people who need things doing.',
    about: 'The job you’re on, its clock, and Directions straight to it. Every contact you’ve met, and the ones you’ve heard about.',
    does: ['The job you’re on, and how long you’ve got', 'Directions to the job on your map', 'Your standing with each contact', 'Drop a job you can’t finish'],
  },
  {
    id: 'crew', name: 'Crew', icon: 'crew', dev: 'Graft Ltd', category: 'Social', sizeMb: 18, rating: 4.4, ratings: '61K',
    tagline: 'Who’s with you, who’s at home.',
    about: 'Everyone who’s on your side: who follows you, who stays at home, and the kit they carry.',
    does: ['Pick who follows you', 'Their health, level and gear', 'Send someone home to rest'],
  },
  {
    id: 'heat', name: 'Heat', icon: 'police', dev: 'Scanner Labs', category: 'News', sizeMb: 33, rating: 3.9, ratings: '140K',
    tagline: 'How hot it is for you, street by street.',
    about: 'Police, locals and gangs, district by district: how much trouble you’re in and how fast it’s cooling. Your name on every street. Your contact on the inside, if you’ve got one.',
    does: ['Police, locals and gang heat in every district', 'Your name, district by district', 'Favours from a friendly copper'],
  },
  {
    id: 'radio', name: 'CaliLabs FM', icon: 'calilabs_fm', dev: 'CaliLabs', category: 'Music', sizeMb: 96, rating: 4.8, ratings: '930K',
    tagline: 'The station live, and your own music.',
    about: 'CaliLabs FM live with Kilowatt on the mic, and every track on demand. Wear CaliPods to listen anywhere.',
    does: ['The station live, wherever it’s got to', 'Every song on demand', 'Favourites, shuffle and repeat'],
  },
  {
    id: 'house', name: 'CaliHome', icon: 'house', dev: 'CaliLabs', category: 'Lifestyle', sizeMb: 42, rating: 4.2, ratings: '77K',
    tagline: 'Move your furniture about from your phone.',
    about: 'Plan your house from your phone: move, turn, store and sell what’s in each room. Works when you’re at home.',
    does: ['Move and turn any piece', 'Store or sell what you don’t want', 'The room you’re in opens first'],
  },
  {
    id: 'firms', name: 'Business', icon: 'briefcase', dev: 'Graft Ltd', category: 'Business', sizeMb: 37, rating: 4.0, ratings: '23K',
    tagline: 'Leases up for grabs, and how yours are doing.',
    about: 'Every business you could lease, what it costs to run, and how much is in each till. Hire staff, fit CCTV, sell up.',
    does: ['Businesses to lease, district by district', 'What’s in each till', 'Staff, CCTV and selling up'],
  },
];

export const APP: Readonly<Record<AppKey, AppInfo>> = Object.fromEntries(APPS.map((a) => [a.id, a])) as Record<AppKey, AppInfo>;

/** Apps you can install and take off again. */
export const STORE_APPS: readonly AppKey[] = APPS.filter((a) => !a.system).map((a) => a.id);
/** What a new phone comes with, on top of the system apps. */
export const STARTER_APPS: readonly AppKey[] = ['cabs', 'jobs', 'crew'];

export interface PhoneSave {
  /** Store apps on the phone, in the order they were installed. */
  apps: AppKey[];
}

export function defaultPhone(): PhoneSave {
  return { apps: [...STARTER_APPS] };
}

/** A save from before the store (no `phone`) had every app: it keeps them all. */
export function sanitisePhone(v: unknown): PhoneSave {
  if (!v || typeof v !== 'object' || !Array.isArray((v as PhoneSave).apps)) return { apps: [...STORE_APPS] };
  const seen = new Set<AppKey>();
  for (const a of (v as PhoneSave).apps) if (typeof a === 'string' && (STORE_APPS as readonly string[]).includes(a)) seen.add(a as AppKey);
  return { apps: [...seen] };
}

const phoneOf = (p: Progress): PhoneSave => (p.save.phone ??= defaultPhone());

export function installed(p: Progress, id: AppKey): boolean {
  return !!APP[id]?.system || phoneOf(p).apps.includes(id);
}

/** Put an app on the phone. False if it's already there or isn't a store app. */
export function install(p: Progress, id: AppKey): boolean {
  if (!(STORE_APPS as readonly string[]).includes(id) || installed(p, id)) return false;
  phoneOf(p).apps.push(id);
  return true;
}

/** Take an app off the phone. System apps stay. Nothing it showed is lost: it all lives in the save. */
export function uninstall(p: Progress, id: AppKey): boolean {
  const ph = phoneOf(p);
  const i = ph.apps.indexOf(id);
  if (APP[id]?.system || i < 0) return false;
  ph.apps.splice(i, 1);
  return true;
}

/** How long a download takes in the store (ms, real time): about a second and a half, longer for big apps. */
export function downloadMs(id: AppKey): number {
  return Math.round(1300 + Math.min(1700, (APP[id]?.sizeMb ?? 30) * 14));
}
