/**
 * The clock to early access (Leeko, 25 Dec 2026): the bar across the foot of the homepage's hero, a panel on the pages
 * about the full game, and a line in the footer and the red strip. The dates and the shops are in config.ts, so a
 * change of date is a change in one place. At nought it says "Any minute now" until EARLY_ACCESS.live is flipped: the
 * site never claims the game's out because a clock ran down.
 */
import { EARLY_ACCESS, PLATFORMS, RELEASE } from '../config.js';
import { GAME_LICENCE, gbp } from '../data/store.js';
import { h, reducedMotion } from '../lib/dom.js';

export const EA_NEWS = '/news/early-access-october-2027';
/** "Steam, PlayStation and Xbox" */
export const PLATFORM_WORDS = PLATFORMS.map((p) => p.name).join(', ').replace(/, ([^,]*)$/, ' and $1');

export interface Left { days: number; hours: number; mins: number; secs: number }
/** What's left till then, never below nought. */
export function timeLeft(now = Date.now(), at = EARLY_ACCESS.at): Left {
  const s = Math.max(0, Math.floor((at - now) / 1000));
  return { days: Math.floor(s / 86_400), hours: Math.floor(s / 3600) % 24, mins: Math.floor(s / 60) % 60, secs: s % 60 };
}
const done = (l: Left) => !(l.days || l.hours || l.mins || l.secs);
const two = (n: number) => String(n).padStart(2, '0');
const UNITS: [keyof Left, string, string][] = [['days', 'day', 'days'], ['hours', 'hour', 'hours'], ['mins', 'min', 'mins'], ['secs', 'sec', 'secs']];
const figure = (k: keyof Left, l: Left) => (k === 'days' ? String(l.days) : two(l[k]));
const overText = () => (EARLY_ACCESS.live ? 'Open now' : 'Any minute now');

// One tick for every clock on the page, on the second. Clocks that have left the page are simply not found.
let ticking = false;
function tick(): void {
  const l = timeLeft();
  document.querySelectorAll<HTMLElement>('[data-cd]').forEach((el) => paint(el, l, true));
  setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
}
function start(): void {
  if (ticking) return;
  ticking = true;
  setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
  document.addEventListener('visibilitychange', () => !document.hidden && document.querySelectorAll<HTMLElement>('[data-cd]').forEach((el) => paint(el, timeLeft(), false)));
}

function paint(el: HTMLElement, l: Left, move: boolean): void {
  const over = EARLY_ACCESS.live || done(l);
  if (over) {
    if (!el.classList.contains('is-over')) {
      el.classList.add('is-over');
      el.replaceChildren(h('b.cd-over', overText()));
    }
    return;
  }
  if (el.dataset.cd === 'line') {
    const text = `${l.days}d ${two(l.hours)}h ${two(l.mins)}m ${two(l.secs)}s`;
    const b = el.querySelector('b')!;
    if (b.textContent !== text) b.textContent = text;
  } else {
    for (const [k, one, many] of UNITS) {
      const box = el.querySelector<HTMLElement>(`[data-u="${k}"]`)!;
      const text = figure(k, l);
      const digits = box.firstElementChild!;
      if (digits.childElementCount !== text.length) digits.replaceChildren(...[...text].map((c) => h('i', c)));
      else [...digits.children].forEach((d, i) => {
        if (d.textContent === text[i]) return;
        // A new element, so its little drop plays again.
        d.replaceWith(h(move && !reducedMotion() ? 'i.drop' : 'i', text[i]));
      });
      const label = l[k] === 1 ? one : many;
      if (box.lastElementChild!.textContent !== label) box.lastElementChild!.textContent = label;
    }
  }
  const spoken = `${l.days} ${l.days === 1 ? 'day' : 'days'} until early access`;
  if (el.getAttribute('aria-label') !== spoken) el.setAttribute('aria-label', spoken);
}

/** Days, hours, minutes and seconds on their plates. */
export function clock(cls = ''): HTMLElement {
  start();
  const el = h(`div.cd${cls}`, { role: 'timer', 'data-cd': 'plates' },
    UNITS.map(([k]) => h('span.cd-u', { 'data-u': k, 'aria-hidden': 'true' }, h('span.cd-n'), h('span.cd-l'))));
  paint(el, timeLeft(), false);
  return el;
}

/** The same in a line of text, for tight spots. */
export function clockLine(): HTMLElement {
  start();
  const el = h('span.cd-line', { role: 'timer', 'data-cd': 'line' }, h('b', { 'aria-hidden': 'true' }));
  paint(el, timeLeft(), false);
  return el;
}

/** A platform's own logo, in white. Its name is there for screen readers. */
export const platformLogo = (p: (typeof PLATFORMS)[number]): HTMLElement => h('img.plogo', { src: p.logo, alt: p.name, title: p.name, width: 32, height: 32, decoding: 'async' });
const shops = () => h('ul.cd-shops', { 'aria-label': 'Where it\u2019ll be' }, PLATFORMS.map((p) => h('li', platformLogo(p))));
const price = () => (GAME_LICENCE.pricePence == null ? '' : ` for ${gbp(GAME_LICENCE.pricePence)}`);

/** Across the foot of the homepage's hero. */
export function heroClock(): HTMLElement {
  return h('section.hero-cd', { 'aria-labelledby': 'cd-title' }, h('div.wrap',
    h('div.cd-words',
      h('h2', { id: 'cd-title' }, EARLY_ACCESS.live ? 'Early access is open' : 'Early access'),
      h('p', h('b', h('i.cd-dow', 'Friday '), `${EARLY_ACCESS.short}, midday`), h('span', `Full release ${RELEASE}`))),
    clock('.big'),
    h('div.cd-go', shops(), h('a.btn.light', { href: '/store' }, `Get in early${price()}`))));
}

export interface PanelWords { title: string; line: string; id?: string; buy?: boolean; news?: boolean }
/** The clock with something to say, on the pages about the full game. */
export function clockPanel({ title, line, id = 'cd-panel', buy = true, news = true }: PanelWords): HTMLElement {
  return h('section.cd-panel', { 'aria-labelledby': id },
    h('div.cd-words', h('h2', { id }, title), h('p', line)),
    h('div.cd-side', clock(), shops()),
    buy || news ? h('div.cd-acts',
      buy ? h('a.btn.red', { href: '/store' }, `Get in early${price()}`) : null,
      news ? h('a.btn', { href: EA_NEWS }, 'What you\u2019re getting') : null) : null);
}

/** In the footer, on every page. */
export function footerClock(): HTMLElement {
  return h('a.footer-cd', { href: EA_NEWS },
    h('span', `Early access, ${EARLY_ACCESS.short}`), clockLine(), h('span.cd-where', PLATFORMS.map(platformLogo)));
}
