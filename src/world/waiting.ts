/**
 * Waiting: sat on a bench, or at home, you can let the clock run on to a time of day (the shops opening, the
 * clubs, the small hours) instead of walking about for it. The clock keeps pace with your feet (`world/clock.ts`),
 * so a day is about an hour of play; this is the way to skip the bits you don't want.
 *
 * Waiting costs what that time would: you get hungrier, grubbier and need the loo as if it had passed, at home's
 * gentler rates indoors. You rest while sat, so energy comes back a little. Like a night's sleep it moves the town's
 * clock only: the business timers stay on play time (`save.playTime`, Leeko's rule).
 */
import type { Progress } from '../progress/Progress';
import { tickNeeds } from '../home/needs';
import { CLOCK_RATE, clockOf, durationText, minutesUntil, passMinutes, timeText } from './clock';

/** The furthest you can wait in one go (game minutes): never round to the same time tomorrow. */
export const WAIT_MAX = 16 * 60;
/** Energy back for every game hour sat waiting. */
export const WAIT_REST_AN_HOUR = 4;

export type WaitId = 'hour' | 'morning' | 'midday' | 'evening' | 'night';

export interface WaitChoice {
  id: WaitId;
  /** Button text: "Till evening (18:00)". */
  label: string;
  /** Game minutes it takes from now. */
  minutes: number;
}

const TO: { id: Exclude<WaitId, 'hour'>; name: string; hour: number }[] = [
  { id: 'morning', name: 'morning', hour: 8 },
  { id: 'midday', name: 'midday', hour: 12 },
  { id: 'evening', name: 'evening', hour: 18 },
  { id: 'night', name: 'night', hour: 22 },
];

/** What you can wait for from this time: an hour, and each time of day not more than `WAIT_MAX` away, soonest first. */
export function waitChoices(clock: number): WaitChoice[] {
  const out: WaitChoice[] = [{ id: 'hour', label: 'An hour', minutes: 60 }];
  const later = TO.map((t) => ({ id: t.id, label: `Till ${t.name} (${String(t.hour).padStart(2, '0')}:00)`, minutes: minutesUntil(clock, t.hour) }))
    .filter((c) => c.minutes > 60 && c.minutes <= WAIT_MAX)
    .sort((a, b) => a.minutes - b.minutes);
  return out.concat(later);
}

export type WaitResult = { ok: true; minutes: number; text: string } | { ok: false; reason: string };

/**
 * Let `minutes` go by sat down. Refused when you're too hungry or need the loo too badly to sit it out (sort that
 * first); otherwise the needs move as that time would move them, energy comes back a little, and the clock moves on.
 */
export function waitFor(p: Progress, minutes: number, home: boolean): WaitResult {
  const m = Math.max(0, Math.min(WAIT_MAX, Math.round(minutes)));
  if (!m) return { ok: false, reason: 'Nothing to wait for.' };
  const n = p.save.needs;
  if (n.hunger < 15) return { ok: false, reason: 'You’re starving. Get something to eat first.' };
  if (n.bladder > 85) return { ok: false, reason: 'You’re bursting. Find a loo first.' };
  // The needs as if that time had passed (in play seconds, as they're kept), energy rested instead of spent.
  const energy = n.energy;
  tickNeeds(n, m / CLOCK_RATE, { home, fighting: false });
  n.energy = Math.min(100, energy + (WAIT_REST_AN_HOUR * m) / 60);
  passMinutes(p, m);
  const now = timeText(clockOf(p));
  const warn = n.hunger < 25 ? ' You’re getting hungry.' : n.bladder > 75 ? ' You need the loo.' : '';
  return { ok: true, minutes: m, text: `Waited ${durationText(m)}. It’s ${now}.${warn}` };
}
