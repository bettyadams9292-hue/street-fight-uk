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

/** What stops a wait (and won't let one start): too hungry, bursting, or filthy. */
export const WAIT_LIMITS = { hunger: 15, bladder: 85, hygiene: 10 } as const;
/** The wait is gone through in steps this long (game minutes), checking you're still all right after each. */
export const WAIT_STEP = 10;
/** Needs wear faster the longer you sit: each hour sat adds this much to the rate (an hour in: ×1.15, eight: ×2.2). */
export const WAIT_WEAR_AN_HOUR = 0.15;

export type NeedStop = 'hunger' | 'bladder' | 'hygiene';
const STOP_TEXT: Record<NeedStop, string> = {
  hunger: 'You need to eat.',
  bladder: 'You need the toilet.',
  hygiene: 'You need a wash.',
};

/** The need that won't let you sit any longer, if one. */
export function needStop(p: Progress): NeedStop | null {
  const n = p.save.needs;
  if (n.bladder >= WAIT_LIMITS.bladder) return 'bladder';
  if (n.hunger <= WAIT_LIMITS.hunger) return 'hunger';
  if (n.hygiene <= WAIT_LIMITS.hygiene) return 'hygiene';
  return null;
}

export type WaitResult =
  | { ok: true; minutes: number; text: string; stopped: NeedStop | null }
  | { ok: false; reason: string; stopped: NeedStop | null };

/**
 * Let up to `minutes` go by sat down, a step at a time. The needs move as that time would, and faster the longer
 * you sit (`WAIT_WEAR_AN_HOUR`); energy comes back a little. If a need gets too bad on the way (`WAIT_LIMITS`) the
 * wait stops there and says so ("You need the toilet."); the time already sat has gone. Refused outright if one is
 * already too bad.
 */
export function waitFor(p: Progress, minutes: number, home: boolean): WaitResult {
  const m = Math.max(0, Math.min(WAIT_MAX, Math.round(minutes)));
  if (!m) return { ok: false, reason: 'Nothing to wait for.', stopped: null };
  const first = needStop(p);
  if (first) return { ok: false, reason: STOP_TEXT[first], stopped: first };
  const n = p.save.needs;
  let done = 0;
  let stopped: NeedStop | null = null;
  while (done < m) {
    const step = Math.min(WAIT_STEP, m - done);
    const wear = 1 + (WAIT_WEAR_AN_HOUR * (done + step / 2)) / 60;
    const energy = n.energy;
    // In play seconds, as the needs are kept; energy rested instead of spent.
    tickNeeds(n, (step / CLOCK_RATE) * wear, { home, fighting: false });
    n.energy = Math.min(100, energy + (WAIT_REST_AN_HOUR * step) / 60);
    passMinutes(p, step);
    done += step;
    stopped = needStop(p);
    if (stopped) break;
  }
  const now = timeText(clockOf(p));
  if (stopped) return { ok: true, minutes: done, stopped, text: `${STOP_TEXT[stopped]} Gave up waiting at ${now}, after ${durationText(done)}.` };
  const warn = n.bladder > 70 ? ' You’ll need the toilet soon.' : n.hunger < 30 ? ' You’re getting hungry.' : '';
  return { ok: true, minutes: done, stopped: null, text: `Waited ${durationText(done)}. It’s ${now}.${warn}` };
}

/** How a wait would go, without waiting: how long you'd last and what would stop you (for the wait screen). */
export function previewWait(p: Progress, minutes: number, home: boolean): { minutes: number; stopped: NeedStop | null } {
  const needs = { ...p.save.needs };
  const clock = p.save.clock;
  const r = waitFor(p, minutes, home);
  Object.assign(p.save.needs, needs);
  p.save.clock = clock;
  return { minutes: r.ok ? r.minutes : 0, stopped: r.stopped };
}

/** "You’d need the toilet after about 2 h 10 min." */
export function stopLine(stop: NeedStop, minutes: number): string {
  const what = stop === 'hunger' ? 'something to eat' : stop === 'bladder' ? 'the toilet' : 'a wash';
  return minutes ? `You’d need ${what} after about ${durationText(minutes)}.` : `You need ${what} first.`;
}
