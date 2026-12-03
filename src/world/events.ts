/**
 * Street events (Living World, Stage C step 4): a data-driven list of things that happen as you walk into a street,
 * by place and time of day, each with a chance, a cooldown in game hours, and never twice running on the same street.
 *
 * At most one event a visit, rolled once when the street is set up (from the street, the trip and the event, so a
 * reload keeps the answer). What each one does uses what's already in the game: a wallet on the pavement is cash to
 * pick up, a scrap is lads coming at you, a sale and happy hour cut a shop's prices (Progress.priceMult), plain clothes
 * double the chance a punter is a copper. The World carries them out; Game says what's happening.
 *
 * Pure: the list and the roll. Saved in `save.events`.
 */
import { ROUGH_DISTRICTS } from '../progress/cops';
import { hash01 } from '../realty/catalogue';
import { hourOf, period, type Period } from './clock';

export type EventId = 'wallet' | 'scrap' | 'sale' | 'happy_hour' | 'plain_clothes' | 'closing_time';

/** Shops a sale can be on, by the area behind their door, and their id in `save.shops`. */
export const SALE_SHOPS: Readonly<Record<string, string>> = { clothes_shop: 'threads', jeweller: 'jeweller', pawn_shop: 'pawn' };
/** Their names on the street, for what Game says. */
export const SALE_NAMES: Readonly<Record<string, string>> = { clothes_shop: 'JD Streets', jeweller: 'H. Sterling', pawn_shop: 'Cash Degenerator' };
export const SALE_MULT = 0.8;
export const HAPPY_MULT = 0.5;
/** A sale lasts this long (game minutes). */
export const SALE_MINUTES = 180;

export interface EventWhere {
  district: string;
  /** Areas behind the street's doors. */
  doors: readonly string[];
  /** Carrying deals to sell. */
  carrying: boolean;
}

export interface EventDef {
  id: EventId;
  /** Where it can happen. */
  where: (w: EventWhere) => boolean;
  /** Parts of the day it can happen in (or exact hours, `hours`). */
  when?: readonly Period[];
  hours?: readonly [from: number, to: number];
  chance: number;
  /** Game hours before it can happen again anywhere. */
  cooldown: number;
  /** What Game says when it starts. */
  text: string;
}

const NIGHT_STREETS = new Set(['Neon Mile', 'Leisure Park', 'High Street', 'City Centre']);

export const EVENTS: readonly EventDef[] = [
  { id: 'happy_hour', where: (w) => w.doors.includes('pub'), hours: [17, 19], chance: 1, cooldown: 20, text: 'Happy hour at Weatherspoons: half price at the bar till seven.' },
  { id: 'sale', where: (w) => w.doors.some((d) => SALE_SHOPS[d]), when: ['morning', 'afternoon'], chance: 0.15, cooldown: 8, text: 'Sale on: 20% off for the next three hours.' },
  { id: 'plain_clothes', where: (w) => w.carrying, when: ['evening', 'night'], chance: 0.22, cooldown: 4, text: 'Word is there’s plain clothes about tonight. Careful who you sell to.' },
  { id: 'scrap', where: (w) => ROUGH_DISTRICTS.has(w.district), when: ['evening', 'night'], chance: 0.14, cooldown: 2, text: 'A scrap’s kicking off up the street.' },
  { id: 'closing_time', where: (w) => NIGHT_STREETS.has(w.district), hours: [23, 2], chance: 0.35, cooldown: 20, text: 'Chucking-out time: the streets are full of the worse for wear.' },
  { id: 'wallet', where: () => true, chance: 0.07, cooldown: 4, text: 'Someone’s dropped their wallet on the pavement.' },
];

export interface EventsSave {
  /** Game clock each event last happened. */
  last: Partial<Record<EventId, number>>;
  /** The street each last happened on (no repeats there). */
  lastArea: Partial<Record<EventId, string>>;
  /** A sale on: which shop, till when (game clock), and how much off. */
  sale?: { shop: string; until: number; mult: number };
  /** Pub regulars you've played (activities/pubGames.ts), and the day: each plays you once a day. */
  played?: Record<string, number>;
}

export function defaultEvents(): EventsSave {
  return { last: {}, lastArea: {} };
}

export function sanitiseEvents(v: unknown): EventsSave {
  const r = (v && typeof v === 'object' ? v : {}) as Partial<EventsSave>;
  const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : undefined);
  const out = defaultEvents();
  for (const e of EVENTS) {
    const t = num(r.last?.[e.id]);
    if (t !== undefined) out.last[e.id] = t;
    const a = r.lastArea?.[e.id];
    if (typeof a === 'string') out.lastArea[e.id] = a;
  }
  const s = r.sale;
  if (s && typeof s.shop === 'string' && num(s.until) !== undefined && typeof s.mult === 'number' && s.mult > 0 && s.mult <= 1) out.sale = { shop: s.shop, until: s.until, mult: s.mult };
  if (r.played && typeof r.played === 'object') {
    out.played = {};
    for (const [k, d] of Object.entries(r.played)) if (typeof d === 'number' && Number.isFinite(d)) out.played[k] = d;
  }
  return out;
}

function inHours(h: number, [from, to]: readonly [number, number]): boolean {
  return to > from ? h >= from && h < to : h >= from || h < to;
}

/** Can this event happen here and now (before its chance)? */
export function eventFits(e: EventDef, w: EventWhere, area: string, clock: number, save: EventsSave): boolean {
  if (e.when && !e.when.includes(period(clock))) return false;
  if (e.hours && !inHours(hourOf(clock), e.hours)) return false;
  const last = save.last[e.id];
  if (last !== undefined && clock - last < e.cooldown * 60) return false;
  if (save.lastArea[e.id] === area) return false;
  return e.where(w);
}

/** The event for this visit, if any: the first in the list that fits and comes up. */
export function rollEvent(w: EventWhere, area: string, trips: number, clock: number, save: EventsSave): EventDef | null {
  for (const e of EVENTS) {
    if (!eventFits(e, w, area, clock, save)) continue;
    if (hash01(`event:${e.id}:${area}:${trips}`) < e.chance) return e;
  }
  return null;
}

/** Remember it happened. */
export function noteEvent(save: EventsSave, id: EventId, area: string, clock: number): void {
  save.last[id] = clock;
  save.lastArea[id] = area;
}
