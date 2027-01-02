/**
 * /admin: the Hard Graft control centre, for Decca, leeko and anyone else the allow-list makes an admin
 * (docs/PLATFORM.md, The control centre). A deck of sections, each opening into what can be done there; every
 * change happens in a sheet that says in plain words what will happen, asks why, and shows the result before it's
 * made. Everything runs on the database's admin_* and mod_* functions, which check the caller themselves and write
 * the audit log: what the page hides from non-admins is courtesy, not security.
 *
 * Styling: static/css/admin.css (the .cc block).
 */
import { AuthError, currentUser, explain, ready, rpc, select } from '../lib/auth.js';
import { h, toast } from '../lib/dom.js';
import { go, type Page } from '../lib/router.js';
import { GAME_LICENCE, PRODUCTS, gbp as pounds } from '../data/store.js';
import { bundleArt } from './storeArt.js';
import { graftLinkView } from './graftLink.js';

export type Section = 'home' | 'traffic' | 'players' | 'licences' | 'promos' | 'store' | 'forum' | 'audit' | 'team';

// ============================================================================================ icons
// Drawn for the control centre: 1.6 px strokes, geometric, each with one filled accent.
const ICONS: Record<string, string> = {
  deck: '<path d="M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z"/><circle cx="16.5" cy="6" r="1" fill="currentColor"/>',
  traffic: '<path d="M3 13h4l3-8 4 14 3-6h4"/><circle cx="10" cy="5" r="1" fill="currentColor"/>',
  players: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.6 2.7-6 6-6s6 2.4 6 6"/><path d="M15.5 5.2a3 3 0 0 1 0 5.6M17.5 14.5c2 .8 3.5 2.8 3.5 5.5"/><circle cx="9" cy="8" r="1" fill="currentColor"/>',
  player: '<circle cx="12" cy="8" r="3.6"/><path d="M5 21c0-4 3.1-7 7-7s7 3 7 7"/><circle cx="12" cy="8" r="1.1" fill="currentColor"/>',
  licence: '<path d="M3 7h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4z"/><path d="M9 7v12" stroke-dasharray="2 2"/><circle cx="15" cy="13" r="1.3" fill="currentColor"/>',
  cash: '<ellipse cx="12" cy="6" rx="7" ry="2.6"/><path d="M5 6v4c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6V6M5 10v4c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6v-4M5 14v4c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6v-4"/><circle cx="12" cy="6" r="1" fill="currentColor"/>',
  lives: '<path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z"/><path d="M7 12h3l1.5-3 2 6 1.5-3h2" />',
  promo: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.6" fill="currentColor"/>',
  store: '<path d="M3 4h3l2.4 11h10.2L21 7H7"/><circle cx="9.5" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5" fill="currentColor"/>',
  forum: '<path d="M3 4h14v10H8l-5 4z"/><path d="M9 17h7l5 3V9h-2"/><circle cx="10" cy="9" r="1" fill="currentColor"/>',
  audit: '<path d="M12 3l8 3v6c0 4.6-3.4 8-8 9-4.6-1-8-4.4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  team: '<path d="M12 20v-8"/><path d="M8.5 15.5a5 5 0 1 1 7 0M5.5 18.5a9 9 0 1 1 13 0"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  back: '<path d="M10 5l-7 7 7 7M3 12h18"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  copy: '<rect x="8" y="8" width="12" height="12"/><path d="M4 16V4h12"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  gift: '<rect x="3" y="9" width="18" height="11"/><path d="M12 9v11M3 13h18M12 9c-2-4-6-4-6-1.5S10 9 12 9c2 0 6 1 6-1.5S14 5 12 9z"/>',
  revoke: '<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>',
  lock: '<rect x="5" y="10" width="14" height="10"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15" r="1.2" fill="currentColor"/>',
  unlock: '<rect x="5" y="10" width="14" height="10"/><path d="M8 10V7a4 4 0 0 1 7.5-2"/><circle cx="12" cy="15" r="1.2" fill="currentColor"/>',
  crown: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/><circle cx="12" cy="5" r="1.1" fill="currentColor"/>',
  badge: '<path d="M12 3l2.4 4.8 5.3.8-3.8 3.7.9 5.3L12 15.1 7.2 17.6l.9-5.3L4.3 8.6l5.3-.8z"/>',
  id: '<rect x="3" y="5" width="18" height="14"/><circle cx="8.5" cy="11" r="2"/><path d="M5.5 16c.6-1.6 1.7-2.4 3-2.4s2.4.8 3 2.4M14 10h4M14 14h3"/>',
  bolt: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
  power: '<path d="M12 3v8"/><path d="M6.3 6.8a8 8 0 1 0 11.4 0"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M4 20h16"/>',
  spark: '<path d="M12 3v5M12 16v5M3 12h5M16 12h5M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3"/>',
  flag: '<path d="M5 21V4h11l-2 4 2 4H5"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
  chevron: '<path d="M9 5l7 7-7 7"/>',
  dice: '<rect x="4" y="4" width="16" height="16"/><circle cx="9" cy="9" r="1.2" fill="currentColor"/><circle cx="15" cy="15" r="1.2" fill="currentColor"/><circle cx="15" cy="9" r="1.2" fill="currentColor"/><circle cx="9" cy="15" r="1.2" fill="currentColor"/>',
};

function ico(name: string, size = 22): HTMLElement {
  return h('span.cc-ico', {
    'aria-hidden': 'true',
    html: `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="miter">${ICONS[name] ?? ''}</svg>`,
  });
}

// ============================================================================================ formatting
const gbp = (n: number | string | null | undefined) => `\u00a3${Number(n ?? 0).toLocaleString('en-GB')}`;
const pence = (p: number) => `\u00a3${(p / 100).toFixed(2)}`;
const day = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '\u2014');
const stamp = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '\u2014');
function ago(iso?: string | null): string {
  if (!iso) return 'never';
  const s = (Date.now() - Date.parse(iso)) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} d ago`;
  return day(iso);
}
const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;
const lives = (n: number) => plural(n, 'life', 'lives');
const money = (currency: string, n: number) => (currency === 'cash' ? gbp(n) : lives(n));
const hue = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);

function avatar(name: string, size: 'sm' | 'md' | 'lg' = 'md'): HTMLElement {
  return h(`span.cc-av.${size}`, { style: { '--h': String(hue(name)) }, 'aria-hidden': 'true' }, (name[0] ?? '?').toUpperCase());
}

type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'staff' | 'dim';
const pill = (text: string, tone: Tone = 'dim', icon?: string) => h(`span.cc-pill.${tone}`, icon ? ico(icon, 14) : null, text);

function countUp(el: HTMLElement, to: number, fmt: (n: number) => string): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || to === 0) { el.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = (t: number) => {
    const k = Math.min(1, (t - t0) / 700);
    el.textContent = fmt(Math.round(to * (1 - Math.pow(1 - k, 3))));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

const loading = (text = 'Loading\u2026') => h('div.cc-loading', { role: 'status' }, h('span.cc-spin', { 'aria-hidden': 'true' }), text);
const empty = (icon: string, title: string, text: string) => h('div.cc-empty', ico(icon, 34), h('b', title), h('p', text));

/** What went wrong, in plain words. The database speaks in codes ("insufficient cash", PGRST202); an admin shouldn't
 * have to. A missing function or table means the site is newer than the database: a migration hasn't been applied
 * yet, which is the friend's job (CLAUDE.md, First priority), so it says so and amber, not red: nothing is broken. */
interface Said { title: string; text: string; detail?: string; tone: 'warn' | 'bad' }
const DB_WORDS: [RegExp, string][] = [
  [/insufficient (cash|lives)/, 'They don\u2019t have that much.'],
  [/amount must not be zero/, 'Pick an amount.'],
  [/amount too large/, 'That amount is too large.'],
  [/already_owned/, 'They already own the game.'],
  [/account_restricted/, 'That account is suspended.'],
  [/no such account/, 'That account doesn\u2019t exist any more.'],
  [/no such licence/, 'That licence doesn\u2019t exist.'],
  [/no such code/, 'That promo code doesn\u2019t exist.'],
  [/licence cannot go from/, 'That licence can\u2019t be changed now: it may already have been taken back.'],
  [/reason_required|a reason is required/, 'Give a reason: a few words is enough.'],
  [/you can't change your own status/, 'You can\u2019t suspend yourself.'],
  [/you can't remove your own admin role/, 'You can\u2019t remove your own admin role. Ask another admin.'],
  [/quantity must be/, 'Make between 1 and 1,000 codes at a time.'],
  [/rate_limited/, 'That\u2019s a lot of changes at once. Wait a moment and try again.'],
  [/no_such_report/, 'That report has already been closed.'],
  [/no_such_post/, 'That post doesn\u2019t exist any more.'],
  [/duplicate key.*code|promotional_codes_code_key/, 'There\u2019s already a promo code with that name. Pick another.'],
  [/promotional_codes_code_check|check constraint/, 'Codes are 3 to 24 letters and numbers.'],
];
function say(e: unknown): Said {
  if (!(e instanceof AuthError)) return { title: 'Something went wrong', text: 'Try again. If it keeps happening, tell whoever looks after the site.', tone: 'bad' };
  const m = e.message.toLowerCase();
  const c = e.code.toUpperCase();
  const fn = /function (?:public\.)?([a-z_]+)/i.exec(e.message)?.[1];
  if (c === 'PGRST202' || c === '42883' || c === 'PGRST205' || c === '42P01' || m.includes('could not find the function') || m.includes('could not find the table') || m.includes('schema cache'))
    return { title: 'This part needs a database update', tone: 'warn', detail: fn ? `Missing: ${fn}` : undefined,
      text: 'The control centre is newer than the database. Whoever looks after Supabase needs to apply the latest migrations (CLAUDE.md, First priority). Nothing has been changed.' };
  if (c === 'NETWORK') return { title: 'Can\u2019t reach the server', text: 'Check your connection and try again.', tone: 'warn' };
  for (const [re, words] of DB_WORDS) if (re.test(m)) return { title: words, text: '', tone: 'warn' };
  if (c === '42501' || c === '401' || c === '403' || m.includes('not allowed') || m.includes('permission denied') || m.includes('jwt'))
    return { title: 'Your account can\u2019t do this', tone: 'bad', text: 'Only admins can. If you\u2019ve just been made one, log out and back in.' };
  return { title: 'Something went wrong', text: explain(e) === e.message ? 'Try again. If it keeps happening, the message below helps whoever looks after the site.' : explain(e), detail: e.message, tone: 'bad' };
}
/** One line for a sheet's footer. */
const sayShort = (e: unknown) => { const s = say(e); return [s.title.replace(/([^.!?])$/, '$1.'), s.text].filter(Boolean).join(' '); };
const problem = (e: unknown) => {
  const s = say(e);
  return h(`div.cc-alert${s.tone === 'warn' ? '.warn' : ''}`, { role: 'alert' }, ico(s.tone === 'warn' ? 'clock' : 'flag', 18),
    h('div', h('b', s.title), s.text ? h('p', s.text) : null, s.detail ? h('small', s.detail) : null));
};

// ============================================================================================ building blocks
interface TileOpts { icon: string; title: string; text: string; href?: string; onClick?: () => void; stat?: string | Node; tone?: Tone; badge?: string }

function tile(o: TileOpts): HTMLElement {
  const inner = [
    h('span.cc-hex', ico(o.icon, 26)),
    h('span.cc-tile-body', h('b', o.title), h('span', o.text)),
    o.stat != null || o.badge ? h('span.cc-tile-stat', o.stat ?? null, o.badge ? h('small', o.badge) : null) : null,
    h('span.cc-tile-go', ico('chevron', 18)),
  ];
  const cls = `.cc-tile${o.tone ? `.${o.tone}` : ''}`;
  return o.href ? h(`a${cls}`, { href: o.href }, inner) : h(`button${cls}`, { type: 'button', on: { click: () => o.onClick?.() } }, inner);
}

function panel(title: string, icon: string, ...kids: (Node | null)[]): HTMLElement {
  return h('section.cc-panel', h('header.cc-panel-head', ico(icon, 18), h('h2', title)), ...kids);
}

/** Radio cards in place of a dropdown: every option is visible, with a line on what it means. */
function choice<T extends string>(label: string, opts: { value: T; title: string; text?: string; icon?: string; tone?: Tone }[], initial: T, onChange?: (v: T) => void) {
  let value = initial;
  const name = `ch-${Math.random().toString(36).slice(2, 8)}`;
  const el = h('fieldset.cc-choice', h('legend', label), opts.map((o) => {
    const input = h('input', { type: 'radio', name, value: o.value, checked: o.value === initial }) as HTMLInputElement;
    input.addEventListener('change', () => { value = o.value; onChange?.(value); });
    return h(`label.cc-opt${o.tone ? `.${o.tone}` : ''}`, input, o.icon ? ico(o.icon, 20) : null, h('span', h('b', o.title), o.text ? h('small', o.text) : null));
  }));
  return { el, get value() { return value; } };
}

/** A number with − and + buttons and quick amounts. */
function stepper(label: string, opts: { quick: number[]; prefix?: string; min?: number; max?: number; start?: number; onChange?: (n: number) => void }) {
  const input = h('input.cc-num', { type: 'number', inputmode: 'numeric', min: String(opts.min ?? 0), max: opts.max != null ? String(opts.max) : null, value: String(opts.start ?? 0), 'aria-label': label }) as HTMLInputElement;
  const get = () => Math.max(opts.min ?? 0, Math.min(opts.max ?? Infinity, Math.trunc(Number(input.value) || 0)));
  const set = (n: number) => { input.value = String(Math.max(opts.min ?? 0, Math.min(opts.max ?? Infinity, n))); opts.onChange?.(get()); };
  input.addEventListener('input', () => opts.onChange?.(get()));
  const big = Math.max(1, opts.quick[0] ?? 1);
  const el = h('div.cc-field',
    h('span.cc-label', label),
    h('div.cc-stepper',
      h('button.cc-step', { type: 'button', 'aria-label': 'Less', on: { click: () => set(get() - big) } }, ico('minus', 18)),
      h('span.cc-num-wrap', opts.prefix ? h('span.cc-prefix', opts.prefix) : null, input),
      h('button.cc-step', { type: 'button', 'aria-label': 'More', on: { click: () => set(get() + big) } }, ico('plus', 18))),
    h('div.cc-quick', opts.quick.map((q) => h('button.cc-chip', { type: 'button', on: { click: () => set(q) } }, `${opts.prefix ?? ''}${q.toLocaleString('en-GB')}`))));
  return { el, get value() { return get(); }, set };
}

/** Why: quick reasons to tap, or your own words. At least 3 characters, kept in the audit log. */
function reasonField(suggest: string[], label = 'Why? (kept in the audit log)') {
  const input = h('input.cc-input', { type: 'text', maxlength: '200', autocomplete: 'off', placeholder: 'Type a reason or pick one', 'aria-label': label }) as HTMLInputElement;
  const el = h('div.cc-field',
    h('span.cc-label', label), input,
    suggest.length ? h('div.cc-quick', suggest.map((s) => h('button.cc-chip', { type: 'button', on: { click: () => { input.value = s; input.dispatchEvent(new Event('input')); } } }, s))) : null);
  return { el, input, get value() { return input.value.trim(); } };
}

function textField(label: string, attrs: Record<string, unknown> = {}, hint?: string) {
  const input = h('input.cc-input', { type: 'text', autocomplete: 'off', ...attrs }) as HTMLInputElement;
  return { el: h('label.cc-field', h('span.cc-label', label), input, hint ? h('small.cc-hint', hint) : null), input };
}

function toggle(label: string, text: string, on = false, onChange?: (v: boolean) => void) {
  const input = h('input', { type: 'checkbox', role: 'switch', checked: on }) as HTMLInputElement;
  input.addEventListener('change', () => onChange?.(input.checked));
  return { el: h('label.cc-switch', h('span', h('b', label), h('small', text)), input, h('span.cc-knob', { 'aria-hidden': 'true' })), input };
}

interface SheetOpts { icon: string; title: string; sub?: string; danger?: boolean }

/** A side sheet (a bottom sheet on phones) for one action. `body` builds the content and returns what the main
 * button does; the button's words come from `label()` so they can say exactly what will happen. */
function sheet(o: SheetOpts, build: (ctx: { setLabel: (t: string) => void; setReady: (ok: boolean, why?: string) => void; close: () => void }) => { body: Node[]; run: () => Promise<boolean | void>; label: string }): void {
  const opener = document.activeElement as HTMLElement | null;
  const dlg = h('dialog.cc-sheet', { 'aria-labelledby': 'cc-sheet-t' }) as HTMLDialogElement;
  const err = h('p.cc-sheet-err', { role: 'alert' });
  const primary = h(`button.cc-btn.${o.danger ? 'danger' : 'primary'}`, { type: 'submit' }) as HTMLButtonElement;
  const close = () => dlg.close();
  const ctx = {
    setLabel: (t: string) => { primary.textContent = t; },
    setReady: (ok: boolean, why = '') => { primary.disabled = !ok; err.textContent = why; err.classList.remove('bad'); },
    close,
  };
  const built = build(ctx);
  ctx.setLabel(built.label);
  const form = h('form.cc-sheet-in', { method: 'dialog', novalidate: true },
    h('header.cc-sheet-head',
      h(`span.cc-hex${o.danger ? '.danger' : ''}`, ico(o.icon, 24)),
      h('div', h('h2', { id: 'cc-sheet-t' }, o.title), o.sub ? h('p', o.sub) : null),
      h('button.cc-x', { type: 'button', 'aria-label': 'Close', on: { click: close } }, ico('close', 20))),
    h('div.cc-sheet-body', built.body),
    h('footer.cc-sheet-foot', err, h('div.cc-sheet-acts', h('button.cc-btn', { type: 'button', on: { click: close } }, 'Cancel'), primary)));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (primary.disabled) return;
    const label = primary.textContent ?? '';
    primary.disabled = true;
    primary.textContent = 'Working\u2026';
    err.textContent = '';
    try {
      const keep = await built.run();
      if (keep !== true) close();
    } catch (x) {
      err.textContent = sayShort(x);
      err.classList.toggle('bad', say(x).tone === 'bad');
    } finally {
      primary.disabled = false;
      primary.textContent = label;
    }
  });
  dlg.append(form);
  dlg.addEventListener('close', () => { dlg.remove(); if (opener?.isConnected) opener.focus({ preventScroll: true }); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
  document.body.append(dlg);
  dlg.showModal();
  requestAnimationFrame(() => dlg.classList.add('open'));
}

/** Asks for a reason, then runs. For actions that need nothing else. */
function reasonSheet(o: SheetOpts & { what: Node | string; confirm: string; suggest: string[] }, run: (reason: string) => Promise<void>): void {
  sheet(o, ({ setReady }) => {
    const r = reasonField(o.suggest);
    const check = () => setReady(r.value.length >= 3, r.value && r.value.length < 3 ? 'A few more words, please.' : '');
    r.input.addEventListener('input', check);
    queueMicrotask(() => { check(); r.input.focus(); });
    return { label: o.confirm, body: [h('div.cc-what', typeof o.what === 'string' ? h('p', o.what) : o.what), r.el], run: () => run(r.value) };
  });
}

interface FeedItem { at: string; icon: string; tone?: Tone; title: string | Node; text?: string | Node }
function timeline(items: FeedItem[], none = 'Nothing yet.'): HTMLElement {
  if (!items.length) return empty('clock', 'Nothing here yet', none);
  return h('ol.cc-timeline', items.map((i) => h(`li.${i.tone ?? 'dim'}`,
    h('span.cc-dot', ico(i.icon, 16)),
    h('div', h('b', i.title), i.text ? h('p', i.text) : null, h('time', { datetime: i.at, title: stamp(i.at) }, ago(i.at))))));
}

/** Filter pills: one choice from a short list, shown all at once. */
function pills<T extends string>(label: string, opts: [T, string][], start: T, onPick: (v: T) => void): HTMLElement {
  const bar = h('div.cc-pills', { role: 'radiogroup', 'aria-label': label });
  const draw = (cur: T) => bar.replaceChildren(...opts.map(([v, l]) =>
    h('button.cc-pillbtn', { type: 'button', role: 'radio', 'aria-checked': String(v === cur), on: { click: () => { draw(v); onPick(v); } } }, l)));
  draw(start);
  return bar;
}

async function copyText(text: string, what: string): Promise<void> {
  try { await navigator.clipboard.writeText(text); toast(`${what} copied.`); } catch { toast(text); }
}

// ============================================================================================ the page
const NAV: [Section, string, string, string][] = [
  ['home', 'Deck', 'deck', '/admin'],
  ['team', 'Graft Link', 'team', '/admin/team'],
  ['traffic', 'Traffic', 'traffic', '/admin/traffic'],
  ['players', 'Players', 'players', '/admin/players'],
  ['licences', 'Licences', 'licence', '/admin/licences'],
  ['promos', 'Promo codes', 'promo', '/admin/promos'],
  ['store', 'Store', 'store', '/admin/store'],
  ['forum', 'Forum', 'forum', '/admin/forum'],
  ['audit', 'Audit log', 'audit', '/admin/audit'],
];

export function adminPage(section: Section = 'home', id?: string): Page {
  const root = h('div.cc-page');
  const view = h('div.cc-view');
  const title = h('h1.cc-title');
  const crumbs = h('nav.cc-crumbs', { 'aria-label': 'Where you are' });
  const lights = h('div.cc-lights');
  const refresh = () => void draw();

  const draw = async () => {
    view.replaceChildren(loading());
    try {
      const [node, heading, trail] = await render(section, id, refresh);
      title.textContent = heading;
      crumbs.replaceChildren(...[['Control centre', '/admin'], ...trail].flatMap(([l, href], i, all) => [
        i ? h('span', { 'aria-hidden': 'true' }, ico('chevron', 12)) : null,
        i === all.length - 1 ? h('span', { 'aria-current': 'page' }, l) : h('a', { href }, l)]).filter((n): n is HTMLElement => n !== null));
      view.replaceChildren(node);
    } catch (e) {
      view.replaceChildren(problem(e));
    }
  };

  void (async () => {
    await ready;
    const me = currentUser();
    const allowed = me ? await rpc<boolean>('is_admin').catch(() => false) : false;
    if (!allowed) {
      document.title = 'Page not found | Hard Graft';
      root.replaceChildren(h('div.cc-denied', ico('lock', 40), h('h1', 'Nothing here'), h('p', 'This page doesn\u2019t exist, or you need to be logged in as an admin to see it.'),
        h('div.cc-row', me ? null : h('a.cc-btn.primary', { href: `/login?next=${encodeURIComponent(location.pathname)}` }, 'Log in'), h('a.cc-btn', { href: '/' }, 'Go home'))));
      return;
    }
    document.title = 'Control centre | Hard Graft';
    const pay = await rpc<boolean>('payments_enabled').catch(() => false);
    lights.replaceChildren(
      h('span.cc-light.ok', { title: 'Your admin session is live' }, h('i'), 'Online'),
      h(`span.cc-light.${pay ? 'ok' : 'warn'}`, { title: pay ? 'People can buy things' : 'Nobody can buy anything yet' }, h('i'), pay ? 'Payments on' : 'Payments off'),
      h('span.cc-me', { title: me!.username || 'Admin' }, avatar(me!.username || 'A', 'sm'), h('span.cc-trunc', me!.username || 'Admin')));
    root.replaceChildren(h('div.cc',
      h('aside.cc-rail', { 'aria-label': 'Control centre' },
        h('a.cc-brand', { href: '/admin' }, h('span.cc-brand-mark', ico('spark', 20)), h('span', 'Control', h('br'), 'centre')),
        h('nav.cc-nav', NAV.map(([s, l, i, href]) => h('a', { href, 'aria-current': s === section ? 'page' : null }, ico(i, 22), h('span', l)))),
        h('a.cc-exit', { href: '/account' }, ico('back', 18), h('span', 'Back to the site'))),
      h('main.cc-main',
        h('header.cc-top', h('div', crumbs, title), lights),
        view)));
    await draw();
  })();
  return { el: root, meta: { title: 'Hard Graft', description: 'Hard Graft: the official site.' } };
}

async function render(section: Section, id: string | undefined, refresh: () => void): Promise<[Node, string, [string, string][]]> {
  switch (section) {
    case 'traffic': return [trafficView(), 'Traffic', [['Traffic', '/admin/traffic']]];
    case 'players': return id ? playerView(id, refresh) : [playersView(), 'Players', [['Players', '/admin/players']]];
    case 'licences': return [licencesView(), 'Licences', [['Licences', '/admin/licences']]];
    case 'promos': return [await promosView(refresh), 'Promo codes', [['Promo codes', '/admin/promos']]];
    case 'store': return [await storeView(), 'Store and payments', [['Store', '/admin/store']]];
    case 'forum': return [await forumView(refresh), 'Forum reports', [['Forum', '/admin/forum']]];
    case 'audit': return [auditView(), 'Audit log', [['Audit log', '/admin/audit']]];
    case 'team': return [graftLinkView(), 'Graft Link', [['Graft Link', '/admin/team']]];
    default: return [await homeView(), greeting(), []];
  }
}

function greeting(): string {
  const hr = new Date().getHours();
  const name = currentUser()?.username || 'boss';
  return `${hr < 12 ? 'Morning' : hr < 18 ? 'Afternoon' : 'Evening'}, ${name}`;
}

// ============================================================================================ deck
interface Overview {
  users: number; verified: number; active: number; suspended: number; licensed: number; unlicensed: number;
  licences_available: number; licences_reserved: number; licences_redeemed: number; licences_revoked: number;
  licences_paid: number; licences_complimentary: number; licences_test: number;
  cash_in_circulation: number; lives_in_circulation: number; payments_enabled: boolean;
  recent_users: { id: string; username: string; created_at: string }[];
  recent_orders: { id: string; product_id: string; status: string; amount_pence: number; created_at: string }[];
  recent_redemptions: { license_id: string; username: string | null; created_at: string }[];
  recent_wallet: { id: string; username: string; currency: string; amount: number; kind: string; reason: string; created_at: string }[];
}

async function homeView(): Promise<HTMLElement> {
  const [o, reports, promos, traffic] = await Promise.all([
    rpc<Overview>('admin_overview'),
    select<{ id: string }>('forum_reports', 'select=id&resolved_at=is.null&limit=200').catch(() => []),
    select<{ id: string; active: boolean }>('promotional_codes', 'select=id,active').catch(() => []),
    rpc<Traffic>('admin_traffic', { p_range: '24h' }).catch(() => null),
  ]);
  const gauge = (label: string, value: number, fmt: (n: number) => string, sub: string, tone: Tone = 'dim') => {
    const b = h('b', fmt(0));
    countUp(b, value, fmt);
    return h(`div.cc-gauge.${tone}`, h('span', label), b, h('small', sub));
  };
  const n = (x: number) => x.toLocaleString('en-GB');
  const feed: FeedItem[] = [
    ...o.recent_users.map((u) => ({ at: u.created_at, icon: 'player', tone: 'info' as Tone, title: h('span', h('a.cc-link', { href: `/admin/players/${u.id}` }, u.username), ' joined') })),
    ...o.recent_redemptions.map((r) => ({ at: r.created_at, icon: 'licence', tone: 'ok' as Tone, title: `${r.username ?? 'Someone'} activated the game` })),
    ...o.recent_wallet.map((t) => ({ at: t.created_at, icon: t.currency === 'cash' ? 'cash' : 'lives', tone: (t.amount > 0 ? 'ok' : 'warn') as Tone,
      title: `${t.username}: ${t.amount > 0 ? '+' : '\u2212'}${money(t.currency, Math.abs(t.amount))}`, text: t.reason })),
    // Only checkouts that were paid: every press of Buy makes an order, and the unpaid ones aren't purchases.
    ...o.recent_orders.filter((r) => r.status === 'paid' || r.status === 'refunded').map((r) => ({ at: r.created_at, icon: 'store', tone: (r.status === 'paid' ? 'ok' : 'dim') as Tone, title: `Order: ${r.product_id}, ${pence(r.amount_pence)}`, text: r.status })),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 14);

  return h('div.cc-deck',
    h('div.cc-gauges',
      gauge('Players', o.users, n, `${n(o.verified)} verified`, 'info'),
      gauge('Own the game', o.licensed, n, `${n(o.unlicensed)} on free accounts`, 'ok'),
      gauge('Codes ready to hand out', o.licences_available, n, `${n(o.licences_redeemed)} used so far`),
      gauge('Cash in players\u2019 wallets', o.cash_in_circulation, gbp, `${lives(o.lives_in_circulation)} too`),
      gauge('Suspended', o.suspended, n, o.suspended ? 'Locked out of the game and forum' : 'Nobody is suspended', o.suspended ? 'warn' : 'dim')),
    h('div.cc-grid',
      tile({ icon: 'traffic', title: 'Traffic', text: 'Who\u2019s on now, how busy it\u2019s been and where people come from.', href: '/admin/traffic', stat: traffic ? n(traffic.now.site + traffic.now.game) : undefined, badge: traffic ? 'on now' : undefined }),
      tile({ icon: 'players', title: 'Players', text: 'Find anyone, give them a pack, cash or lives, suspend, change roles.', href: '/admin/players', stat: n(o.users) }),
      tile({ icon: 'licence', title: 'Licences', text: 'Give someone the game, make codes to hand out, take one back.', href: '/admin/licences', stat: n(o.licences_available), badge: 'ready' }),
      tile({ icon: 'promo', title: 'Promo codes', text: 'Make codes that give cash, lives, a discount or an unlock.', href: '/admin/promos', stat: n(promos.filter((p) => p.active).length), badge: 'live' }),
      tile({ icon: 'store', title: 'Store', text: o.payments_enabled ? 'Orders, payments and refunds.' : 'Payments are switched off. See what\u2019s needed to open.', href: '/admin/store', tone: o.payments_enabled ? undefined : 'warn' }),
      tile({ icon: 'forum', title: 'Forum reports', text: 'Posts people have flagged. Remove them or leave them up.', href: '/admin/forum', stat: n(reports.length), tone: reports.length ? 'warn' : undefined, badge: reports.length ? 'to check' : 'all clear' }),
      tile({ icon: 'audit', title: 'Audit log', text: 'Every change any admin has made, who did it and why.', href: '/admin/audit' }),
      tile({ icon: 'team', title: 'Graft Link', text: 'Who\u2019s grafting, whose Claude is waiting and what Unity\u2019s doing.', href: '/admin/team' })),
    h('div.cc-split',
      panel('Do it now', 'bolt',
        h('div.cc-quickacts',
          h('a.cc-qa', { href: '/admin/players' }, ico('search', 18), 'Find a player'),
          h('button.cc-qa', { type: 'button', on: { click: () => makeCodesSheet(() => go('/admin/licences')) } }, ico('licence', 18), 'Make licence codes'),
          h('button.cc-qa', { type: 'button', on: { click: () => promoSheet(() => go('/admin/promos')) } }, ico('promo', 18), 'New promo code'),
          h('a.cc-qa', { href: '/admin/forum' }, ico('flag', 18), 'Check reports'),
          h('a.cc-qa', { href: '/admin/audit' }, ico('audit', 18), 'What\u2019s changed'))),
      panel('Live feed', 'clock', timeline(feed, 'New players, activations and wallet changes show here as they happen.'))));
}

// ============================================================================================ traffic
interface Count { name: string | null; n: number }
interface Slot { at: string; visits: number; games: number; views: number }
type Range = '24h' | '7d' | '30d';
interface Traffic {
  range: Range; since: string; counting_since: string | null; comparable: boolean;
  now: { site: number; game: number; members: number }; now_pages: Count[];
  visits: number; visits_before: number; games: number; games_before: number; views: number; views_before: number;
  series: Slot[]; pages: Count[]; sources: Count[]; devices: Count[];
}
const PAGE_NAMES: Record<string, string> = {
  '/': 'Home', '/play': 'Playing the game', '/game': 'The Game', '/town': 'The Town', '/phone': 'The CaliPhone', '/online': 'Hard Graft Online', '/wiki': 'GraftWiki',
  '/music': 'Spliffify', '/cartoons': 'Cartoons', '/community': 'Community', '/news': 'News', '/store': 'Store', '/store/thanks': 'Order thanks', '/signup': 'Sign up', '/login': 'Log in',
  '/account': 'Your account', '/activate': 'Activate licence', '/forgot': 'Forgotten password', '/reset': 'New password', '/not-found': 'Page not found',
};
/** A page in words: its own name, or its section and the last part of its address. */
function pageName(path: string): string {
  if (PAGE_NAMES[path]) return PAGE_NAMES[path];
  if (path.startsWith('/community/t/')) return 'Forum thread';
  const parts = path.split('/').filter(Boolean);
  const last = parts[parts.length - 1].replace(/-/g, ' ');
  return `${PAGE_NAMES[`/${parts[0]}`] ?? parts[0]}: ${last}`;
}
const DEVICES: Record<string, string> = { phone: 'Phones', tablet: 'Tablets', computer: 'Computers' };
const LONDON = 'Europe/London';
const hour = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: LONDON });
const shortDay = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: LONDON });
const slotName = (iso: string, range: Range) => (range === '24h' ? `${shortDay(iso)}, ${hour(iso)}` : new Date(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: LONDON }));

/** Visits as columns. Hover or tap one for its numbers; the same numbers are in the table under it. */
function visitsChart(t: Traffic): HTMLElement {
  const peak = Math.max(...t.series.map((s) => s.visits));
  // The top of the scale: the next round number that halves cleanly.
  const pow = 10 ** Math.floor(Math.log10(Math.max(peak, 1)));
  const top = peak <= 4 ? 4 : [1, 2, 4, 6, 8, 10].map((k) => k * pow).find((k) => k >= peak && k % 2 === 0) ?? 10 * pow;
  const every = t.range === '24h' ? 6 : t.range === '7d' ? 1 : 7;
  const tip = h('div.cc-tr-tip', { hidden: true });
  const cols = t.series.map((s, i) => h('div.cc-tr-col', { 'data-i': String(i) }, h('i', { style: { height: `${(s.visits / top) * 100}%` } })));
  const plot = h('div.cc-tr-plot', { role: 'img', 'aria-label': `Visits over time: ${plural(t.visits, 'visit')}, ${peak} at the busiest. The numbers are in the table below.` },
    h('span.cc-tr-line', { style: { bottom: '100%' } }, top.toLocaleString('en-GB')), h('span.cc-tr-line', { style: { bottom: '50%' } }, (top / 2).toLocaleString('en-GB')),
    h('div.cc-tr-cols', cols), tip);
  const show = (e: Event) => {
    const col = (e.target as Element).closest<HTMLElement>('.cc-tr-col');
    if (!col) return;
    const i = Number(col.dataset.i);
    const s = t.series[i];
    cols.forEach((c) => c.classList.toggle('on', c === col));
    tip.replaceChildren(h('b', plural(s.visits, 'visit')), h('span', `${plural(s.views, 'page')} opened`), h('span', `${plural(s.games, 'game')} started`), h('small', slotName(s.at, t.range)));
    tip.hidden = false;
    const x = (i + 0.5) / cols.length;
    tip.style.left = `${x * 100}%`;
    tip.style.transform = `translateX(${x < 0.2 ? '0' : x > 0.8 ? '-100%' : '-50%'})`;
  };
  plot.addEventListener('pointerover', show);
  plot.addEventListener('pointerdown', show);
  plot.addEventListener('pointerleave', () => { tip.hidden = true; cols.forEach((c) => c.classList.remove('on')); });
  return h('div.cc-tr-chart', plot,
    h('div.cc-tr-axis', { 'aria-hidden': 'true' }, t.series.map((s, i) => ((t.series.length - 1 - i) % every ? null : h('span', { style: { left: `${((i + 0.5) / t.series.length) * 100}%` } }, t.range === '24h' ? hour(s.at) : shortDay(s.at))))),
    h('details.cc-tr-table', h('summary', 'See the numbers'),
      h('div', { tabindex: '0', role: 'region', 'aria-label': 'Traffic numbers' }, h('table',
        h('thead', h('tr', ['When', 'Visits', 'Pages', 'Games'].map((c) => h('th', { scope: 'col' }, c)))),
        h('tbody', [...t.series].reverse().map((s) => h('tr', h('th', { scope: 'row' }, slotName(s.at, t.range)), [s.visits, s.views, s.games].map((v) => h('td', v.toLocaleString('en-GB'))))))))));
}

/** A ranked list with a thin bar for each row's share of the biggest. */
function ranked(rows: { name: string; note?: string; n: number }[], none: string): HTMLElement {
  if (!rows.length) return h('p.cc-meta', none);
  const most = Math.max(...rows.map((r) => r.n));
  return h('ol.cc-tr-list', rows.map((r) => h('li',
    h('span.cc-trunc', { title: r.note ?? r.name }, r.name), h('b', r.n.toLocaleString('en-GB')),
    h('i', { 'aria-hidden': 'true' }, h('i', { style: { width: `${(r.n / most) * 100}%` } })))));
}

function trafficView(): HTMLElement {
  const n = (x: number) => x.toLocaleString('en-GB');
  const live = h('div');
  const body = h('div', { 'aria-busy': 'true' }, loading());
  let range: Range = '24h';
  let asked = 0;

  const paint = (t: Traffic) => {
    const on = t.now.site + t.now.game;
    live.replaceChildren(h(`div.cc-status${on ? '.ok' : ''}`, h('span.cc-hex', ico('traffic', 26)),
      h('div', h('b', on ? `${n(on)} on now` : 'Nobody on right now'),
        h('p', on ? `${n(t.now.site)} on the website, ${n(t.now.game)} playing the game. ${n(t.now.members)} logged in.` : 'Anyone with the site or the game open shows here within a minute.'),
        t.now_pages.length ? h('div.cc-badges', t.now_pages.map((p) => pill(`${pageName(p.name!)} \u00b7 ${n(p.n)}`))) : null)));
    if (!t.counting_since) {
      body.replaceChildren(empty('traffic', 'No visits counted yet', 'They start showing here as soon as someone opens the site. Admins and moderators aren\u2019t counted.'));
      return;
    }
    const change = (now: number, was: number) => {
      if (!t.comparable) return `Counting since ${shortDay(t.counting_since!)}`;
      const span = t.range === '24h' ? 'the day before' : t.range === '7d' ? 'the week before' : 'the 30 days before';
      if (!was) return `None ${span}`;
      const pc = Math.round(((now - was) / was) * 100);
      return pc ? `${pc > 0 ? 'Up' : 'Down'} ${n(Math.abs(pc))}% on ${span}` : `Level with ${span}`;
    };
    const gauge = (label: string, value: string, sub: string, tone: Tone = 'dim') => h(`div.cc-gauge.${tone}`, h('span', label), h('b', value), h('small', sub));
    body.replaceChildren(
      h('div.cc-gauges',
        gauge('Visits', n(t.visits), change(t.visits, t.visits_before), 'info'),
        gauge('Pages opened', n(t.views), change(t.views, t.views_before)),
        gauge('Pages a visit', t.visits ? (t.views / t.visits).toFixed(1) : '\u2014', 'On average'),
        gauge('Games started', n(t.games), change(t.games, t.games_before), 'ok')),
      panel(t.range === '24h' ? 'Visits by the hour' : 'Visits by the day', 'traffic', visitsChart(t)),
      h('div.cc-tr-split',
        panel('Most opened pages', 'eye', ranked(t.pages.map((p) => ({ name: pageName(p.name!), note: p.name!, n: p.n })), 'No pages opened in this time.')),
        panel('Where they came from', 'external', ranked(t.sources.map((s) => ({ name: s.name ?? 'Straight here', note: s.name ?? 'Typed the address, used a bookmark, or came from an app', n: s.n })), 'No visits in this time.')),
        panel('What they\u2019re on', 'player', ranked(t.devices.map((d) => ({ name: DEVICES[d.name!] ?? d.name!, n: d.n })), 'No visits in this time.'))),
      h('p.cc-note.cc-tr-note', 'A visit is one stay on the site, so the same person coming back later counts again. Nothing says who anyone is, admins and moderators aren\u2019t counted, and numbers are kept for 90 days.'));
  };
  const load = async (quiet = false) => {
    const mine = ++asked;
    if (!quiet) body.setAttribute('aria-busy', 'true');
    try {
      const t = await rpc<Traffic>('admin_traffic', { p_range: range });
      if (mine === asked) paint(t);
    } catch (e) {
      // A missed refresh leaves the last numbers up; the next one is 20 seconds away.
      if (mine === asked && !quiet) { live.replaceChildren(); body.replaceChildren(problem(e)); }
    }
    if (mine === asked) body.setAttribute('aria-busy', 'false');
  };
  void load();
  const root = h('div.cc-traffic', live,
    h('div.cc-toolbar', pills<Range>('How far back', [['24h', 'Last 24 hours'], ['7d', 'Last 7 days'], ['30d', 'Last 30 days']], range, (v) => { range = v; void load(); })),
    body);
  let shown = false;
  const timer = setInterval(() => {
    if (!root.isConnected) { if (shown) clearInterval(timer); return; }
    shown = true;
    // Never redraw under someone's pointer, or while they're reading the table.
    if (document.hidden || body.querySelector('.cc-tr-plot:hover, .cc-tr-table[open]')) return;
    void load(true);
  }, 20_000);
  return root;
}

// ============================================================================================ players
interface UserRow { id: string; username: string; email: string; email_verified: boolean; status: string; roles: string[]; owns_game: boolean; cash: number; lives: number; created_at: string; last_login_at: string | null }
type PlayerFilter = 'all' | 'owners' | 'free' | 'suspended' | 'staff' | 'unverified';

function badges(u: { status: string; roles: string[]; owns_game: boolean; email_verified: boolean }): HTMLElement {
  return h('span.cc-badges',
    u.roles.includes('admin') ? pill('Admin', 'staff', 'crown') : null,
    u.roles.includes('moderator') ? pill('Moderator', 'info', 'badge') : null,
    u.status === 'suspended' ? pill('Suspended', 'bad', 'lock') : null,
    u.owns_game ? pill('Owns the game', 'ok', 'licence') : pill('Free account', 'dim'),
    u.email_verified ? null : pill('Email not verified', 'warn'));
}

function playersView(): HTMLElement {
  const q = h('input.cc-search-in', { type: 'search', placeholder: 'Username, email or licence', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'search', 'aria-label': 'Search players by username, email, account ID or licence code' }) as HTMLInputElement;
  const list = h('div.cc-cards', { 'aria-live': 'polite', 'aria-busy': 'false' });
  // A search that looks like a licence (a whole code, or its last four) also finds who holds it.
  const byLicence = h('div.cc-licfound');
  const more = h('div.cc-more');
  const count = h('span.cc-count');
  let rows: UserRow[] = [];
  let filter: PlayerFilter = 'all';
  let offset = 0;
  let timer = 0;
  const PAGE = 60;
  const keep = (u: UserRow) => filter === 'all' ? true
    : filter === 'owners' ? u.owns_game : filter === 'free' ? !u.owns_game
    : filter === 'suspended' ? u.status === 'suspended' : filter === 'staff' ? u.roles.length > 0 : !u.email_verified;
  const paint = () => {
    const shown = rows.filter(keep);
    count.textContent = shown.length === rows.length ? plural(rows.length, 'player') : `${shown.length} of ${plural(rows.length, 'player')}`;
    list.replaceChildren(...(shown.length ? shown.map((u) => h('a.cc-card', { href: `/admin/players/${u.id}` },
      h('div.cc-card-top', avatar(u.username), h('div', h('b', { title: u.username }, u.username), h('small', { title: u.email }, u.email))),
      badges(u),
      h('div.cc-card-stats',
        h('span', ico('cash', 16), gbp(u.cash)),
        h('span', ico('lives', 16), String(u.lives)),
        h('span', ico('clock', 16), u.last_login_at ? `Seen ${ago(u.last_login_at)}` : `Joined ${day(u.created_at)}`)))) : [empty('players', 'No players match', 'Try a shorter search, or another filter.')]));
  };
  let asked = 0;
  const findLicence = async (text: string, n: number) => {
    byLicence.replaceChildren();
    const code = text.toUpperCase().replace(/\s+/g, '');
    if (!/^(HG-?)?[A-Z0-9]{4}(-?[A-Z0-9]{4}){0,3}$/.test(code)) return;
    try {
      const found = (await rpc<LicenceRow[]>('admin_find_licences', { p_query: code, p_status: null, p_limit: 5, p_offset: 0 })).filter((l) => l.owner_id);
      if (n !== asked || !found.length) return;
      byLicence.replaceChildren(h('p.cc-search-hint', 'Licence ', ...found.flatMap((l, i) => [i ? ', ' : '', h('b', `\u2026${l.code_hint}`), ' belongs to ',
        h('a.cc-link', { href: `/admin/players/${l.owner_id}` }, l.owner_username ?? 'a player')]), '.'));
    } catch { /* a licence search that fails leaves the player search as it is */ }
  };
  const load = async (reset: boolean) => {
    const n = reset ? ++asked : asked;
    if (reset) { offset = 0; rows = []; list.replaceChildren(loading('Searching\u2026')); list.setAttribute('aria-busy', 'true'); void findLicence(q.value.trim(), n); }
    try {
      const got = await rpc<UserRow[]>('admin_search_users', { p_query: q.value.trim() || null, p_limit: PAGE, p_offset: offset });
      if (n !== asked) return; // a newer search has started
      list.setAttribute('aria-busy', 'false');
      rows = rows.concat(got);
      offset += got.length;
      paint();
      more.replaceChildren(...(got.length === PAGE ? [h('button.cc-btn', { type: 'button', on: { click: () => void load(false) } }, 'Show more players')] : []));
    } catch (e) {
      list.replaceChildren(problem(e));
    }
  };
  q.addEventListener('input', () => { clearTimeout(timer); timer = window.setTimeout(() => void load(true), 280); });
  void load(true);
  // Straight into the search with a keyboard and mouse; not on a phone, where it would throw the keyboard up.
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) requestAnimationFrame(() => q.isConnected && q.focus({ preventScroll: true }));
  return h('div',
    h('div.cc-search', ico('search', 22), q),
    byLicence,
    h('div.cc-toolbar',
      pills<PlayerFilter>('Show', [['all', 'Everyone'], ['owners', 'Own the game'], ['free', 'Free accounts'], ['suspended', 'Suspended'], ['staff', 'Admins and mods'], ['unverified', 'Not verified']], 'all', (v) => { filter = v; paint(); }),
      count),
    list, more);
}

interface Detail {
  profile: { id: string; username: string; status: string; status_reason: string | null; created_at: string; last_login_at: string | null };
  email: string; email_verified: boolean; roles: string[];
  wallet: { cash: number; lives: number } | null;
  licence: { id: string; hint: string; status: string; source: string; activated_at: string | null; order_id: string | null } | null;
  transactions: { id: string; currency: string; amount: number; balance_before: number; balance_after: number; kind: string; reason: string; created_at: string }[];
  orders: { id: string; product_id: string; status: string; amount_pence: number; created_at: string }[];
  promos: { code: string; at: string; cash: number; lives: number }[];
  audit: { action: string; actor_username: string | null; reason: string | null; created_at: string }[];
}

const SOURCE_NAME: Record<string, string> = { paid: 'bought', complimentary: 'a gift', migration: 'existing player', test: 'test', promo: 'promotion' };

async function playerView(id: string, refresh: () => void): Promise<[Node, string, [string, string][]]> {
  const d = await rpc<Detail | null>('admin_user_detail', { p_user: id });
  if (!d) return [empty('player', 'No such player', 'They may have deleted their account.'), 'Player', [['Players', '/admin/players'], ['Not found', '']]];
  const p = d.profile;
  const self = currentUser()?.id === p.id;
  const owns = d.licence?.status === 'redeemed';
  const suspended = p.status === 'suspended';
  const cash = d.wallet?.cash ?? 0;
  const lv = d.wallet?.lives ?? 0;
  const ctx: PlayerCtx = { id: p.id, name: p.username, cash, lives: lv, refresh };

  const hero = h('section.cc-hero',
    avatar(p.username, 'lg'),
    h('div.cc-hero-id',
      h('h2', p.username),
      h('p', d.email, d.email_verified ? null : h('em', ' (not verified)')),
      h('div', h('span', d.roles.length ? null : pill('Player', 'dim')), badges({ status: p.status, roles: d.roles, owns_game: owns, email_verified: d.email_verified })),
      h('p.cc-meta', `Joined ${day(p.created_at)} \u00b7 last logged in ${ago(p.last_login_at)}`)),
    h('div.cc-hero-stats',
      h('div', ico('cash', 20), h('b', gbp(cash)), h('small', 'Cash')),
      h('div', ico('lives', 20), h('b', String(lv)), h('small', 'Lives')),
      h('div', ico('licence', 20), h('b', owns ? 'Owned' : 'Free'), h('small', owns ? `Licence \u2026${d.licence!.hint}` : 'No licence'))));

  const acts = h('div.cc-grid.acts',
    tile({ icon: 'gift', title: 'Give a pack', text: 'Anything from the Store, on us.', tone: 'ok', onClick: () => packSheet(ctx, owns) }),
    tile({ icon: 'cash', title: 'Give or take cash', text: `They have ${gbp(cash)}.`, onClick: () => walletSheet(ctx, 'cash') }),
    tile({ icon: 'lives', title: 'Give or take lives', text: `They have ${lives(lv)}.`, onClick: () => walletSheet(ctx, 'lives') }),
    owns
      ? tile({ icon: 'revoke', title: 'Take the game back', text: `Licence \u2026${d.licence!.hint}, ${SOURCE_NAME[d.licence!.source] ?? d.licence!.source}.`, tone: 'warn', onClick: () => revokeSheet(d.licence!.id, d.licence!.hint, p.username, refresh) })
      : tile({ icon: 'gift', title: 'Give them the game', text: d.licence ? `Their last licence was ${d.licence.status}.` : 'They\u2019re on a free account.', onClick: () => giveGameSheet(ctx) }),
    suspended
      ? tile({ icon: 'unlock', title: 'Lift the suspension', text: p.status_reason ? `Suspended: ${p.status_reason}` : 'Let them back in.', tone: 'ok', onClick: () => accessSheet(ctx, false) })
      : tile({ icon: 'lock', title: 'Suspend the account', text: self ? 'You can\u2019t suspend yourself.' : 'Lock them out of the game and forum.', tone: 'warn', onClick: () => self ? toast('You can\u2019t suspend yourself.') : accessSheet(ctx, true) }),
    tile({ icon: 'crown', title: 'Roles', text: d.roles.length ? `Now: ${d.roles.map((r) => r === 'admin' ? 'admin' : 'moderator').join(' and ')}.` : 'A regular player.', onClick: () => rolesSheet(ctx, d.roles, self) }),
    tile({ icon: 'id', title: 'Copy account ID', text: 'For support messages or the database.', onClick: () => void copyText(p.id, 'Account ID') }));

  const history = h('div');
  const all: (FeedItem & { kind: string })[] = [
    ...d.transactions.map((t) => ({ kind: 'money', at: t.created_at, icon: t.currency === 'cash' ? 'cash' : 'lives', tone: (t.amount > 0 ? 'ok' : 'warn') as Tone,
      title: `${t.amount > 0 ? '+' : '\u2212'}${money(t.currency, Math.abs(t.amount))} (now ${money(t.currency, t.balance_after)})`, text: `${t.reason} \u00b7 ${t.kind.replace(/_/g, ' ')}` })),
    ...d.orders.filter((o) => o.status === 'paid' || o.status === 'refunded').map((o) => ({ kind: 'orders', at: o.created_at, icon: 'store', tone: (o.status === 'paid' ? 'ok' : 'dim') as Tone, title: `Order: ${o.product_id}, ${pence(o.amount_pence)}`, text: o.status })),
    ...d.promos.map((r) => ({ kind: 'promos', at: r.at, icon: 'promo', tone: 'info' as Tone, title: `Used code ${r.code}`, text: [r.cash ? gbp(r.cash) : '', r.lives ? lives(r.lives) : ''].filter(Boolean).join(' and ') || undefined })),
    ...d.audit.map((a) => ({ kind: 'admin', at: a.created_at, icon: 'audit', tone: 'dim' as Tone, title: `${actionName(a.action)} by ${a.actor_username ?? 'the system'}`, text: a.reason ?? undefined })),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const showHist = (k: string) => history.replaceChildren(timeline(all.filter((i) => k === 'all' || i.kind === k), 'Nothing of this kind on their account yet.'));
  showHist('all');

  const node = h('div',
    h('a.cc-back', { href: '/admin/players' }, ico('back', 16), 'All players'),
    hero,
    suspended ? h('div.cc-alert', ico('lock', 18), h('p', h('b', 'Suspended. '), p.status_reason ?? 'No reason was given.')) : null,
    h('h3.cc-h', 'What do you want to do?'),
    acts,
    h('h3.cc-h', 'History'),
    pills('History', [['all', 'Everything'], ['money', 'Cash and lives'], ['orders', 'Orders'], ['promos', 'Promo codes'], ['admin', 'Admin changes']], 'all', showHist),
    history);
  return [node, p.username, [['Players', '/admin/players'], [p.username, '']]];
}

interface PlayerCtx { id: string; name: string; cash: number; lives: number; refresh: () => void }

function walletSheet(c: PlayerCtx, currency: 'cash' | 'lives'): void {
  const isCash = currency === 'cash';
  const have = isCash ? c.cash : c.lives;
  sheet({ icon: isCash ? 'cash' : 'lives', title: isCash ? 'Give or take cash' : 'Give or take lives', sub: `${c.name} has ${money(currency, have)} right now.` }, ({ setLabel, setReady }) => {
    let dir: 'give' | 'take' = 'give';
    const after = h('div.cc-preview');
    const reason = reasonField([]);
    const suggest = { give: ['Competition prize', 'Sorry for a bug', 'Thank-you gift', 'Refund'], take: ['Correcting a mistake', 'Took advantage of a bug', 'Payment reversed'] };
    const paintReasons = () => {
      const chips = reason.el.querySelector('.cc-quick') ?? reason.el.appendChild(h('div.cc-quick'));
      chips.replaceChildren(...suggest[dir].map((s) => h('button.cc-chip', { type: 'button', on: { click: () => { reason.input.value = s; update(); } } }, s)));
    };
    const amount = stepper(isCash ? 'How much' : 'How many lives', { quick: isCash ? [100, 500, 1000, 5000, 25000] : [1, 3, 5, 10], start: isCash ? 100 : 1, prefix: isCash ? '\u00a3' : undefined, onChange: () => update() });
    const update = () => {
      const n = amount.value;
      const result = dir === 'give' ? have + n : have - n;
      const what = money(currency, n);
      after.replaceChildren(
        h('span', h('small', 'Now'), h('b', money(currency, have))),
        ico('chevron', 20),
        h(`span.${result < 0 ? 'bad' : dir === 'give' ? 'ok' : 'warn'}`, h('small', 'After'), h('b', result < 0 ? 'Not enough' : money(currency, result))));
      setLabel(dir === 'give' ? `Give ${c.name} ${what}` : `Take ${what} from ${c.name}`);
      setReady(n > 0 && result >= 0 && reason.value.length >= 3,
        n <= 0 ? 'Pick an amount.' : result < 0 ? `${c.name} only has ${money(currency, have)}.` : reason.value && reason.value.length < 3 ? 'A few more words in the reason, please.' : '');
    };
    const dirChoice = choice('Give or take away?', [
      { value: 'give', title: 'Give', text: `Adds to ${c.name}\u2019s wallet`, icon: 'plus', tone: 'ok' },
      { value: 'take', title: 'Take away', text: 'Never below zero', icon: 'minus', tone: 'warn' },
    ], 'give', (v) => { dir = v; paintReasons(); update(); });
    reason.input.addEventListener('input', update);
    paintReasons();
    queueMicrotask(update);
    const key = `admin:${crypto.randomUUID()}`;
    return {
      label: '',
      body: [dirChoice.el, amount.el, after, reason.el, h('p.cc-note', 'This shows on their account and in the audit log with your name.')],
      run: async () => {
        const n = amount.value * (dir === 'give' ? 1 : -1);
        await rpc('admin_adjust_wallet', { p_user: c.id, p_currency: currency, p_amount: n, reason: reason.value, p_key: key });
        toast(dir === 'give' ? `Gave ${c.name} ${money(currency, amount.value)}.` : `Took ${money(currency, amount.value)} from ${c.name}.`);
        c.refresh();
      },
    };
  });
}

/**
 * A Store pack, free: the same cash or lives (the extra included) a buyer gets, or the game itself. The pack's name goes
 * in the reason, so the player's history and the audit log say which it was. No order is made: nothing was bought.
 */
function packSheet(c: PlayerCtx, owns: boolean): void {
  sheet({ icon: 'gift', title: `Give ${c.name} a pack`, sub: 'Straight from the Store, free. It\u2019s on their account as soon as you press the button.' }, ({ setLabel, setReady }) => {
    const game = { id: GAME_LICENCE.id, name: 'The game', what: owns ? 'They already own it' : 'Early access and the full game', price: GAME_LICENCE.pricePence, kind: 'game' as const, total: 0 };
    const packs = [game, ...PRODUCTS.map((p) => {
      const total = p.amount + (p.bonus ?? 0);
      return { id: p.id, name: p.name, what: `${money(p.kind, total)}${p.bonus ? ' with the extra' : ''}`, price: p.pricePence as number | null, kind: p.kind, total };
    })];
    let picked: (typeof packs)[number] | null = null;
    const after = h('div.cc-preview', { hidden: true });
    const reason = reasonField(['Competition prize', 'Giveaway', 'Sorry for a bug', 'Thank-you gift', 'Content creator']);
    const update = () => {
      after.hidden = !picked || picked.kind === 'game';
      if (picked && picked.kind !== 'game') {
        const have = picked.kind === 'cash' ? c.cash : c.lives;
        after.replaceChildren(h('span', h('small', 'Now'), h('b', money(picked.kind, have))), ico('chevron', 20), h('span.ok', h('small', 'After'), h('b', money(picked.kind, have + picked.total))));
      }
      setLabel(picked ? `Give ${c.name} ${picked.kind === 'game' ? 'the game' : picked.name}` : 'Give the pack');
      setReady(!!picked && reason.value.length >= 3, !picked ? 'Pick a pack.' : reason.value && reason.value.length < 3 ? 'A few more words in the reason, please.' : '');
    };
    const list = h('fieldset.cc-packs', h('legend', 'Which one?'), packs.map((p) => {
      const input = h('input', { type: 'radio', name: 'cc-pack', value: p.id, disabled: p.kind === 'game' && owns }) as HTMLInputElement;
      input.addEventListener('change', () => { picked = p; update(); });
      return h('label.cc-pack', input, bundleArt(p.id), h('b', p.name), h('small', p.what), p.price != null ? h('small.dim', `${pounds(p.price)} in the Store`) : null);
    }));
    reason.input.addEventListener('input', update);
    queueMicrotask(update);
    // A second press after a dropped connection can't give the same pack twice.
    const key = `admin:pack:${crypto.randomUUID()}`;
    return {
      label: '',
      body: [list, after, reason.el, h('p.cc-note', 'It shows on their account and in the audit log with your name and the pack\u2019s.')],
      run: async () => {
        const p = picked!;
        if (p.kind === 'game') {
          const r = await rpc<{ ok: boolean; error?: string }>('admin_issue_licence', { p_user: c.id, p_source: 'complimentary', reason: reason.value });
          if (!r.ok) throw new Error(r.error === 'already_owned' ? `${c.name} already owns the game.` : 'The licence couldn\u2019t be made.');
        } else {
          await rpc('admin_adjust_wallet', { p_user: c.id, p_currency: p.kind, p_amount: p.total, reason: `${p.name} pack: ${reason.value}`, p_key: `${key}:${p.id}` });
        }
        toast(p.kind === 'game' ? `${c.name} now owns the game.` : `Gave ${c.name} ${p.name}: ${money(p.kind, p.total)}.`);
        c.refresh();
      },
    };
  });
}

const LICENCE_KINDS = [
  { value: 'complimentary', title: 'A gift', text: 'Free: a prize, a thank-you or a creator copy', icon: 'gift' },
  { value: 'migration', title: 'Existing player', text: 'They played before accounts existed', icon: 'player' },
  { value: 'test', title: 'Testing only', text: 'For our own test accounts. Not for players.', icon: 'spark', tone: 'warn' as Tone },
] as const;

function giveGameSheet(c: PlayerCtx): void {
  sheet({ icon: 'gift', title: `Give ${c.name} the game`, sub: 'A new licence is made and put on their account straight away.' }, ({ setReady }) => {
    const kind = choice<'complimentary' | 'migration' | 'test'>('What kind of licence?', [...LICENCE_KINDS], 'complimentary');
    const reason = reasonField(['Competition winner', 'Content creator', 'Played the preview', 'Support case']);
    const check = () => setReady(reason.value.length >= 3);
    reason.input.addEventListener('input', check);
    queueMicrotask(check);
    return {
      label: `Give ${c.name} the game`,
      body: [kind.el, reason.el, h('p.cc-note', 'They can play on any device as soon as they log in. You can take it back later if you need to.')],
      run: async () => {
        const r = await rpc<{ ok: boolean; error?: string }>('admin_issue_licence', { p_user: c.id, p_source: kind.value, reason: reason.value });
        if (!r.ok) throw new Error(r.error === 'already_owned' ? `${c.name} already owns the game.` : 'The licence couldn\u2019t be made.');
        toast(`${c.name} now owns the game.`);
        c.refresh();
      },
    };
  });
}

function revokeSheet(licence: string, hint: string, owner: string | null, done: () => void): void {
  reasonSheet({ icon: 'revoke', danger: true, title: owner ? `Take the game back from ${owner}` : `Cancel the licence \u2026${hint}`,
    what: h('ul.cc-list', owner ? h('li', `${owner} can\u2019t play from the next time the game checks.`) : h('li', 'Nobody can activate this code.'), h('li', 'The licence can never be used again.'), h('li', 'Its history is kept.')),
    confirm: owner ? `Take it back from ${owner}` : 'Cancel this licence', suggest: ['Payment refunded', 'Code was leaked', 'Given by mistake', 'Breaking the rules'] },
  async (reason) => {
    await rpc('admin_revoke_licence', { p_licence: licence, reason });
    toast('Licence taken back.');
    done();
  });
}

function accessSheet(c: PlayerCtx, suspend: boolean): void {
  reasonSheet({ icon: suspend ? 'lock' : 'unlock', danger: suspend, title: suspend ? `Suspend ${c.name}` : `Lift ${c.name}\u2019s suspension`,
    what: suspend
      ? h('ul.cc-list', h('li', 'They can still log in and read the site.'), h('li', 'They can\u2019t play, post in the forum or use codes.'), h('li', 'Their cash, lives and licence are kept for when you lift it.'))
      : h('ul.cc-list', h('li', 'They can play, post and use codes again straight away.')),
    confirm: suspend ? `Suspend ${c.name}` : `Let ${c.name} back in`,
    suggest: suspend ? ['Abusive in the forum', 'Cheating', 'Chargeback', 'Asked us to'] : ['Appeal accepted', 'Suspended by mistake', 'Time served'] },
  async (reason) => {
    await rpc('admin_set_account_status', { p_user: c.id, p_status: suspend ? 'suspended' : 'active', reason });
    toast(suspend ? `${c.name} is suspended.` : `${c.name} is back in.`);
    c.refresh();
  });
}

function rolesSheet(c: PlayerCtx, roles: string[], self: boolean): void {
  sheet({ icon: 'crown', title: `${c.name}\u2019s roles`, sub: 'Switch a role on or off, then save.' }, ({ setReady, setLabel }) => {
    const want = { moderator: roles.includes('moderator'), admin: roles.includes('admin') };
    const reason = reasonField(['Joining the team', 'Leaving the team', 'Helping with the forum']);
    const changes = () => (['moderator', 'admin'] as const).filter((r) => want[r] !== roles.includes(r));
    const update = () => {
      const ch = changes();
      setLabel(ch.length ? `Save ${ch.length === 1 ? 'the change' : 'both changes'}` : 'Nothing to save');
      setReady(ch.length > 0 && reason.value.length >= 3, ch.length && reason.value && reason.value.length < 3 ? 'A few more words in the reason, please.' : '');
    };
    const mod = toggle('Moderator', 'Can pin, lock and remove forum posts and close reports.', want.moderator, (v) => { want.moderator = v; update(); });
    const adm = toggle('Admin', 'Everything in this control centre: players, money, licences, codes.', want.admin, (v) => { want.admin = v; update(); });
    if (self && roles.includes('admin')) { adm.input.disabled = true; adm.el.append(h('small.cc-hint', 'You can\u2019t remove your own admin role. Ask another admin.')); }
    reason.input.addEventListener('input', update);
    queueMicrotask(update);
    return {
      label: 'Save',
      body: [h('div.cc-switches', mod.el, adm.el), reason.el],
      run: async () => {
        for (const r of changes()) await rpc('admin_set_role', { p_user: c.id, p_role: r, p_grant: want[r], reason: reason.value });
        toast('Roles saved.');
        c.refresh();
      },
    };
  });
}

// ============================================================================================ licences
interface LicenceRow { id: string; code_hint: string; status: string; source: string; owner_id: string | null; owner_username: string | null; created_at: string; activated_at: string | null; revoked_at: string | null; note: string | null }
const STATUS: Record<string, [string, Tone]> = {
  available: ['Ready to hand out', 'info'], reserved: ['Held at sign-up', 'warn'], redeemed: ['In use', 'ok'], revoked: ['Taken back', 'dim'], cancelled: ['Cancelled', 'dim'],
};

function makeCodesSheet(done: () => void): void {
  sheet({ icon: 'licence', title: 'Make licence codes', sub: 'Codes you can hand out. Whoever activates one gets the full game.' }, ({ setLabel, setReady }) => {
    const qty = stepper('How many codes', { quick: [1, 5, 10, 25, 100], start: 1, min: 1, max: 1000, onChange: () => update() });
    const kind = choice<'complimentary' | 'test'>('What are they for?', [
      { value: 'complimentary', title: 'Giving away', text: 'Prizes, gifts, creators, press', icon: 'gift' },
      { value: 'test', title: 'Testing', text: 'For our own test accounts', icon: 'spark', tone: 'warn' },
    ], 'complimentary');
    const note = textField('Label (optional)', { maxlength: '200', placeholder: 'e.g. Christmas giveaway' }, 'Helps you find this batch later.');
    const update = () => { const n = qty.value; setLabel(`Make ${plural(n, 'code')}`); setReady(n >= 1 && n <= 1000, n > 1000 ? 'Up to 1,000 at a time.' : ''); };
    queueMicrotask(update);
    return {
      label: '',
      body: [qty.el, kind.el, note.el, h('p.cc-note', 'You\u2019ll see the codes once, straight after. Only a fingerprint of each is kept, so copy or download them then.')],
      run: async () => {
        const rows = await rpc<{ license_id: string; code: string }[]>('admin_generate_licences', { qty: qty.value, p_source: kind.value, p_note: note.input.value.trim() || null });
        done();
        codesSheet(rows.map((r) => r.code));
      },
    };
  });
}

function codesSheet(codes: string[]): void {
  const text = codes.join('\n');
  sheet({ icon: 'check', title: `${plural(codes.length, 'new code')}`, sub: 'Copy or download them now: they can\u2019t be shown again.' }, () => ({
    label: 'Done, I\u2019ve saved them',
    body: [
      h('ol.cc-codes', codes.map((c) => h('li', h('code', c), h('button.cc-iconbtn', { type: 'button', 'aria-label': `Copy ${c}`, on: { click: () => void copyText(c, 'Code') } }, ico('copy', 16))))),
      h('div.cc-row',
        h('button.cc-btn', { type: 'button', on: { click: () => void copyText(text, 'All codes') } }, ico('copy', 16), 'Copy all'),
        h('button.cc-btn', { type: 'button', on: { click: () => {
          const a = h('a', { href: URL.createObjectURL(new Blob([text + '\n'], { type: 'text/plain' })), download: `hard-graft-licences-${new Date().toISOString().slice(0, 10)}.txt` }) as HTMLAnchorElement;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        } } }, ico('download', 16), 'Download as a file')),
    ],
    run: async () => {},
  }));
}

function licencesView(): HTMLElement {
  const out = h('div.cc-rows');
  const more = h('div.cc-more');
  const q = h('input.cc-search-in', { type: 'search', placeholder: 'Last four of a code, a whole code, a username or ID', autocomplete: 'off', 'aria-label': 'Find a licence' }) as HTMLInputElement;
  let status = '';
  let timer = 0;
  const row = (l: LicenceRow) => {
    const [label, tone] = STATUS[l.status] ?? [l.status, 'dim' as Tone];
    const hist = h('div.cc-row-more');
    const actions = h('div.cc-row-acts',
      h('button.cc-btn.small', { type: 'button', on: { click: async (e: Event) => {
        const b = e.currentTarget as HTMLButtonElement;
        if (hist.childElementCount) { hist.replaceChildren(); b.textContent = 'History'; return; }
        b.textContent = 'Hide history';
        hist.replaceChildren(loading());
        try {
          const rows = await rpc<{ action: string; detail: string | null; created_at: string }[]>('admin_licence_history', { p_licence: l.id });
          hist.replaceChildren(timeline(rows.map((r) => ({ at: r.created_at, icon: 'licence', title: r.action.replace(/_/g, ' '), text: r.detail ?? undefined }))));
        } catch (x) { hist.replaceChildren(problem(x)); }
      } } }, 'History'),
      l.status !== 'revoked' && l.status !== 'cancelled'
        ? h('button.cc-btn.small', { type: 'button', on: { click: () => revokeSheet(l.id, l.code_hint, l.owner_username, () => void find(true)) } }, l.owner_id ? 'Take it back' : 'Cancel it')
        : null);
    return h('article.cc-lrow',
      h('div.cc-lrow-main',
        h('span.cc-code', '\u2026', l.code_hint),
        pill(label, tone),
        pill(SOURCE_NAME[l.source] ?? l.source, 'dim'),
        l.owner_id ? h('a.cc-owner', { href: `/admin/players/${l.owner_id}`, title: l.owner_username ?? undefined }, avatar(l.owner_username ?? '?', 'sm'), h('span', l.owner_username ?? 'a player')) : null,
        h('small.cc-meta', l.activated_at ? `Activated ${day(l.activated_at)}` : `Made ${day(l.created_at)}`, l.note ? ` \u00b7 ${l.note}` : ''),
        actions),
      hist);
  };
  let offset = 0;
  const find = async (reset: boolean) => {
    if (reset) { offset = 0; out.replaceChildren(loading('Searching\u2026')); }
    try {
      const rows = await rpc<LicenceRow[]>('admin_find_licences', { p_query: q.value.trim() || null, p_status: status || null, p_limit: 100, p_offset: offset });
      if (reset) out.replaceChildren();
      offset += rows.length;
      if (!offset) out.replaceChildren(empty('licence', 'No licences match', 'Try another status, or make some codes.'));
      else out.append(...rows.map(row));
      more.replaceChildren(...(rows.length === 100 ? [h('button.cc-btn', { type: 'button', on: { click: () => void find(false) } }, 'Show more')] : []));
    } catch (e) {
      out.replaceChildren(problem(e));
    }
  };
  q.addEventListener('input', () => { clearTimeout(timer); timer = window.setTimeout(() => void find(true), 280); });
  void find(true);
  return h('div',
    h('div.cc-grid.acts',
      tile({ icon: 'licence', title: 'Make licence codes', text: 'A batch of codes to hand out or give away.', onClick: () => makeCodesSheet(() => void find(true)) }),
      tile({ icon: 'gift', title: 'Give a player the game', text: 'Find them, then choose \u201cGive them the game\u201d.', href: '/admin/players' }),
      tile({ icon: 'store', title: 'Bought licences', text: 'Made automatically when a payment clears. See the store.', href: '/admin/store' })),
    h('h3.cc-h', 'Find a licence'),
    h('div.cc-search', ico('search', 22), q),
    h('div.cc-toolbar', pills('Status', [['', 'All'], ['available', 'Ready to hand out'], ['redeemed', 'In use'], ['reserved', 'Held at sign-up'], ['revoked', 'Taken back']], '', (v) => { status = v; void find(true); })),
    out, more);
}

// ============================================================================================ promo codes
interface Promo { id: string; code: string; description: string | null; reward_cash: number; reward_lives: number; discount_percent: number; reward_key: string | null; starts_at: string | null; expires_at: string | null; max_redemptions: number | null; per_user_limit: number; redemption_count: number; active: boolean; created_at: string }

function promoSheet(done: () => void): void {
  sheet({ icon: 'promo', title: 'New promo code', sub: 'A word people type on their account page to get something.' }, ({ setReady, setLabel }) => {
    const code = textField('The code', { maxlength: '24', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'e.g. XMAS500' }, '3 to 24 letters and numbers. People can type it in any case.');
    const roll = h('button.cc-btn.small', { type: 'button', on: { click: () => { code.input.value = `HG${Math.random().toString(36).slice(2, 8).toUpperCase()}`; update(); } } }, ico('dice', 16), 'Make one up');
    code.el.append(roll);
    const desc = textField('What it\u2019s for (only admins see this)', { maxlength: '200', placeholder: 'e.g. Christmas stream giveaway' });
    const gives = { cash: false, lives: false, disc: false, key: false };
    const cashN = stepper('Cash', { quick: [100, 500, 1000, 5000], start: 500, prefix: '\u00a3', onChange: () => update() });
    const livesN = stepper('Lives', { quick: [1, 3, 5, 10], start: 3, onChange: () => update() });
    const discN = stepper('Store discount (%)', { quick: [10, 20, 25, 50], start: 10, max: 90, onChange: () => update() });
    const keyIn = textField('Unlock name', { maxlength: '64', spellcheck: 'false', placeholder: 'e.g. skin.gold' }, 'The game decides what an unlock name gives.');
    const reveal = (box: HTMLElement, on: boolean) => { box.hidden = !on; };
    const wrap = (k: keyof typeof gives, title: string, text: string, box: HTMLElement) => {
      const t = toggle(title, text, false, (v) => { gives[k] = v; reveal(box, v); update(); });
      reveal(box, false);
      return h('div.cc-give', t.el, box);
    };
    const starts = textField('Starts', { type: 'datetime-local' }, 'Leave empty to start straight away.');
    const ends = textField('Ends', { type: 'datetime-local' }, 'Leave empty to run until you switch it off.');
    const weekBtn = h('button.cc-chip', { type: 'button', on: { click: () => { const d = new Date(Date.now() + 7 * 864e5); ends.input.value = new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); } } }, 'Ends in a week');
    const monthBtn = h('button.cc-chip', { type: 'button', on: { click: () => { const d = new Date(Date.now() + 30 * 864e5); ends.input.value = new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); } } }, 'Ends in a month');
    let unlimited = true;
    const total = stepper('Total uses', { quick: [10, 50, 100, 500], start: 100, min: 1 });
    total.el.hidden = true;
    const unl = toggle('No limit on total uses', 'Anyone can use it until it ends.', true, (v) => { unlimited = v; total.el.hidden = v; });
    const per = stepper('Uses per player', { quick: [1, 2, 5], start: 1, min: 1 });
    const live = toggle('Switch it on now', 'Off, it waits until you switch it on from the list.', true);
    const update = () => {
      const c = code.input.value.trim().toUpperCase();
      const any = (gives.cash && cashN.value > 0) || (gives.lives && livesN.value > 0) || (gives.disc && discN.value > 0) || (gives.key && keyIn.input.value.trim());
      setLabel(c ? `Create ${c}` : 'Create code');
      setReady(/^[A-Z0-9]{3,24}$/.test(c) && !!any, c && !/^[A-Z0-9]{3,24}$/.test(c) ? 'Codes are 3 to 24 letters and numbers.' : c && !any ? 'Choose at least one thing it gives.' : '');
    };
    code.input.addEventListener('input', update);
    keyIn.input.addEventListener('input', update);
    queueMicrotask(update);
    const iso = (v: string) => (v ? new Date(v).toISOString() : null);
    return {
      label: '',
      body: [
        code.el, desc.el,
        h('fieldset.cc-group', h('legend', 'What does it give?'),
          wrap('cash', 'Cash', 'Added to their wallet', cashN.el),
          wrap('lives', 'Lives', 'Added to their wallet', livesN.el),
          wrap('disc', 'A store discount', 'Money off their next purchase', discN.el),
          wrap('key', 'An unlock', 'A named reward the game understands', keyIn.el),
          h('p.cc-note', 'Promo codes never give the game. Use a licence code for that.')),
        h('fieldset.cc-group', h('legend', 'When does it run?'), starts.el, ends.el, h('div.cc-quick', weekBtn, monthBtn)),
        h('fieldset.cc-group', h('legend', 'How many times?'), unl.el, total.el, per.el),
        live.el,
      ],
      run: async () => {
        const c = code.input.value.trim().toUpperCase();
        await rpc('admin_save_promo', {
          p_id: null, p_code: c, p_description: desc.input.value.trim() || null,
          p_cash: gives.cash ? cashN.value : 0, p_lives: gives.lives ? livesN.value : 0, p_discount: gives.disc ? discN.value : 0,
          p_reward_key: gives.key ? keyIn.input.value.trim() || null : null, p_starts: iso(starts.input.value), p_expires: iso(ends.input.value),
          p_max: unlimited ? null : total.value, p_per_user: per.value, p_active: live.input.checked,
        });
        toast(`${c} created${live.input.checked ? ' and live' : ', switched off for now'}.`);
        done();
      },
    };
  });
}

async function promosView(refresh: () => void): Promise<HTMLElement> {
  const [list, recent] = await Promise.all([
    select<Promo>('promotional_codes', 'select=*&order=created_at.desc'),
    select<{ created_at: string; cash: number; lives: number; promotional_codes: { code: string } | null; profiles: { username: string } | null }>(
      'promotional_code_redemptions', 'select=created_at,cash,lives,promotional_codes(code),profiles(username)&order=created_at.desc&limit=30'),
  ]);
  const now = Date.now();
  const card = (p: Promo) => {
    const ended = p.expires_at && Date.parse(p.expires_at) < now;
    const waiting = p.starts_at && Date.parse(p.starts_at) > now;
    const used = p.redemption_count;
    const sw = h('input', { type: 'checkbox', role: 'switch', checked: p.active, 'aria-label': `${p.code} on or off` }) as HTMLInputElement;
    sw.addEventListener('change', async () => {
      sw.disabled = true;
      try {
        await rpc('admin_set_promo_active', { p_id: p.id, p_active: sw.checked, reason: null });
        toast(`${p.code} is ${sw.checked ? 'on' : 'off'}.`);
        refresh();
      } catch (e) { sw.checked = !sw.checked; toast(sayShort(e)); } finally { sw.disabled = false; }
    });
    const state: [string, Tone] = !p.active ? ['Off', 'dim'] : ended ? ['Ended', 'dim'] : waiting ? ['Starts later', 'warn'] : ['Live', 'ok'];
    return h(`article.cc-promo${p.active && !ended ? '.live' : ''}`,
      h('header', h('code', p.code), pill(state[0], state[1]), h('label.cc-switch.mini', sw, h('span.cc-knob', { 'aria-hidden': 'true' }))),
      p.description ? h('p', p.description) : null,
      h('div.cc-badges',
        p.reward_cash ? pill(gbp(p.reward_cash), 'ok', 'cash') : null,
        p.reward_lives ? pill(lives(p.reward_lives), 'ok', 'lives') : null,
        p.discount_percent ? pill(`${p.discount_percent}% off`, 'info', 'store') : null,
        p.reward_key ? pill(`Unlock: ${p.reward_key}`, 'info', 'spark') : null),
      h('div.cc-usage',
        h('div.cc-bar', h('i', { style: { width: p.max_redemptions ? `${Math.min(100, (used / p.max_redemptions) * 100)}%` : `${Math.min(100, used ? 12 + Math.log10(used + 1) * 22 : 0)}%` } })),
        h('small', p.max_redemptions ? `${used} of ${p.max_redemptions} used` : `${plural(used, 'use')}, no limit`, ` \u00b7 ${p.per_user_limit} each`)),
      h('small.cc-meta', p.starts_at ? `From ${stamp(p.starts_at)}` : 'From creation', ' \u00b7 ', p.expires_at ? `until ${stamp(p.expires_at)}` : 'no end date'));
  };
  return h('div',
    h('div.cc-grid.acts',
      tile({ icon: 'promo', title: 'Create a promo code', text: 'Cash, lives, a discount or an unlock, for a giveaway or an apology.', onClick: () => promoSheet(refresh) })),
    h('h3.cc-h', 'Your codes'),
    list.length ? h('div.cc-promos', list.map(card)) : empty('promo', 'No promo codes yet', 'Create one above. It stays off until you switch it on, unless you choose otherwise.'),
    h('h3.cc-h', 'Recently used'),
    timeline(recent.map((r) => ({ at: r.created_at, icon: 'promo', tone: 'info' as Tone, title: `${r.profiles?.username ?? 'Someone'} used ${r.promotional_codes?.code ?? 'a code'}`,
      text: [r.cash ? gbp(r.cash) : '', r.lives ? lives(r.lives) : ''].filter(Boolean).join(' and ') || undefined })), 'Nobody has used a code yet.'));
}

// ============================================================================================ store
async function storeView(): Promise<HTMLElement> {
  const [rows, events, on] = await Promise.all([
    select<{ id: string; product_id: string; status: string; amount_pence: number; email: string | null; provider_payment_ref: string | null; created_at: string; paid_at: string | null; refunded_at: string | null; user_id: string | null; profiles: { username: string } | null }>(
      'orders', 'select=id,product_id,status,amount_pence,email,provider_payment_ref,created_at,paid_at,refunded_at,user_id,profiles(username)&order=created_at.desc&limit=200'),
    select<{ id: string; event_type: string; result: string | null; received_at: string }>('payment_events', 'select=id,event_type,result,received_at&order=received_at.desc&limit=40'),
    rpc<boolean>('payments_enabled'),
  ]);
  const paid = rows.filter((r) => r.status === 'paid');
  const takings = paid.reduce((n, r) => n + r.amount_pence, 0);
  const tone = (s: string): Tone => (s === 'paid' ? 'ok' : s === 'refunded' ? 'warn' : 'dim'); // an unpaid checkout charged nobody: grey, not a problem
  const done = rows.filter((r) => r.status === 'paid' || r.status === 'refunded');
  const unpaid = rows.filter((r) => r.status !== 'paid' && r.status !== 'refunded');
  const orderRows = (list: typeof rows) => h('div.cc-rows', list.map((o) => h('article.cc-lrow', h('div.cc-lrow-main',
    ico('store', 20), h('b', o.product_id), pill(o.status, tone(o.status)), h('span.cc-amt', pence(o.amount_pence)),
    o.user_id ? h('a.cc-owner', { href: `/admin/players/${o.user_id}`, title: o.profiles?.username ?? undefined }, avatar(o.profiles?.username ?? '?', 'sm'), h('span', o.profiles?.username ?? 'a player')) : h('span.cc-meta', o.email ?? 'guest'),
    h('small.cc-meta', stamp(o.created_at), o.provider_payment_ref ? ` \u00b7 ${o.provider_payment_ref}` : '')))));
  return h('div',
    h(`div.cc-status.${on ? 'ok' : 'warn'}`,
      h('span.cc-hex', ico('power', 26)),
      h('div',
        h('b', on ? 'Payments are on' : 'Payments are off'),
        h('p', on ? 'People can buy the game, cash and lives. Paid orders give their items automatically.'
          : 'Nobody can buy anything, and no order can be marked paid. To open the store, the site owner sets the Stripe keys in Vercel, then switches payments on in both places (docs/PLATFORM.md, Turning payments on).'))),
    h('div.cc-gauges',
      h('div.cc-gauge.ok', h('span', 'Taken'), h('b', pence(takings)), h('small', `${plural(paid.length, 'paid order')}`)),
      h('div.cc-gauge', h('span', 'Checkouts opened'), h('b', String(rows.length)), h('small', `${plural(unpaid.length, 'not paid', 'not paid')}, of the last 200`)),
      h('div.cc-gauge.warn', h('span', 'Refunded'), h('b', String(rows.filter((r) => r.status === 'refunded').length)), h('small', 'Licences from refunds are taken back'))),
    h('h3.cc-h', 'Orders'),
    done.length ? orderRows(done) : empty('store', 'No orders yet', on ? 'Paid orders appear here the moment Stripe confirms them.' : 'Orders appear here once payments are switched on.'),
    unpaid.length ? h('details.cc-unpaid', h('summary', `Checkouts that weren\u2019t paid (${unpaid.length})`),
      h('p.cc-meta', 'Every press of Buy opens a checkout. These were left, closed or replaced, and nobody was charged for them.'),
      orderRows(unpaid)) : null,
    h('h3.cc-h', 'Messages from Stripe'),
    timeline(events.map((e) => ({ at: e.received_at, icon: 'bolt', tone: (e.result === 'ok' || e.result === 'fulfilled' ? 'ok' : 'dim') as Tone, title: e.event_type, text: e.result ?? undefined })), 'Stripe hasn\u2019t sent anything yet.'));
}

// ============================================================================================ forum
async function forumView(refresh: () => void): Promise<HTMLElement> {
  const reports = await select<{ id: string; post_id: string; reporter_id: string; reason: string; created_at: string }>(
    'forum_reports', 'select=id,post_id,reporter_id,reason,created_at&resolved_at=is.null&order=created_at.desc&limit=100');
  if (!reports.length) return h('div', h('div.cc-status.ok', h('span.cc-hex', ico('check', 26)), h('div', h('b', 'All clear'), h('p', 'Nobody has flagged anything. Reported posts show up here.'))),
    h('div.cc-grid.acts', tile({ icon: 'forum', title: 'Open the forum', text: 'Moderators can pin, lock and remove from any thread too.', href: '/community' })));
  const ids = (k: string[]) => [...new Set(k)].join(',');
  const [posts, cards] = await Promise.all([
    select<{ id: string; thread_id: string; author_id: string; body: string | null; removed: boolean }>('forum_post_view', `select=id,thread_id,author_id,body,removed&id=in.(${ids(reports.map((r) => r.post_id))})`),
    select<{ id: string; username: string }>('profile_cards', `select=id,username&id=in.(${ids(reports.map((r) => r.reporter_id))})`),
  ]);
  const threads = posts.length ? await select<{ id: string; title: string }>('forum_threads', `select=id,title&id=in.(${ids(posts.map((p) => p.thread_id))})`) : [];
  const authors = posts.length ? await select<{ id: string; username: string }>('profile_cards', `select=id,username&id=in.(${ids(posts.map((p) => p.author_id))})`) : [];
  const name = (list: { id: string; username: string }[], id: string) => list.find((c) => c.id === id)?.username ?? 'someone';
  return h('div',
    h('p.cc-lede', `${plural(reports.length, 'post')} to look at. Read each one and decide: take it down, or leave it up and close the report.`),
    h('div.cc-reports', reports.map((r) => {
      const post = posts.find((p) => p.id === r.post_id);
      const thread = threads.find((t) => t.id === post?.thread_id);
      return h('article.cc-report',
        h('header', ico('flag', 18), h('b', { title: name(cards, r.reporter_id) }, `Reported by ${name(cards, r.reporter_id)}`), h('time', { datetime: r.created_at, title: stamp(r.created_at) }, ago(r.created_at))),
        h('p.cc-report-why', r.reason),
        h('blockquote', h('small', `${name(authors, post?.author_id ?? '')} wrote${thread ? ` in \u201c${thread.title}\u201d` : ''}:`), h('p', post?.removed ? '(already removed)' : (post?.body ?? '').slice(0, 600) || '(empty)')),
        h('div.cc-row',
          h('button.cc-btn', { type: 'button', on: { click: () => reasonSheet({ icon: 'trash', danger: true, title: 'Take this post down', what: 'Readers see a note that a moderator removed it. Every report on it is closed.', confirm: 'Take it down', suggest: ['Abuse', 'Spam', 'Hate speech', 'Spoilers', 'Personal information'] },
            async (reason) => { await rpc('mod_remove_post', { p_post: r.post_id, p_removed: true, reason }); toast('Post taken down.'); refresh(); }) } }, ico('trash', 16), 'Take it down'),
          h('button.cc-btn', { type: 'button', on: { click: () => reasonSheet({ icon: 'check', title: 'Leave it up', what: 'The post stays as it is and this report is closed.', confirm: 'Leave it up', suggest: ['Within the rules', 'Banter, not abuse', 'Already dealt with'] },
            async (reason) => { await rpc('mod_resolve_report', { p_report: r.id, reason }); toast('Report closed.'); refresh(); }) } }, ico('check', 16), 'Leave it up'),
          thread ? h('a.cc-btn', { href: `/community/t/${thread.id}#post-${r.post_id}` }, ico('external', 16), 'See it in the thread') : null));
    })));
}

// ============================================================================================ audit
const ACTIONS: Record<string, string> = {
  'wallet.adjust': 'Changed a wallet', 'licence.issue': 'Gave the game', 'licence.revoke': 'Took a licence back', 'licence.generate': 'Made licence codes',
  'account.status': 'Changed account access', 'role.grant': 'Gave a role', 'role.revoke': 'Removed a role', 'role.bootstrap': 'Made an admin from the allow-list',
  'promo.save': 'Saved a promo code', 'promo.active': 'Switched a promo code', 'forum.remove': 'Took a post down', 'forum.restore': 'Put a post back',
  'forum.thread': 'Changed a thread', 'forum.report_closed': 'Closed a report',
};
const actionName = (a: string) => ACTIONS[a] ?? a.replace(/[._]/g, ' ');

function diff(before: unknown, after: unknown): Node | null {
  const b = (before ?? {}) as Record<string, unknown>;
  const a = (after ?? {}) as Record<string, unknown>;
  const keys = [...new Set([...Object.keys(b), ...Object.keys(a)])];
  if (!keys.length) return null;
  return h('span.cc-diff', keys.map((k) => h('span', h('small', k.replace(/_/g, ' ')), b[k] != null ? h('s', String(b[k])) : null, b[k] != null ? ' \u2192 ' : '', h('b', String(a[k] ?? '\u2014')))));
}

function auditView(): HTMLElement {
  const out = h('div');
  const more = h('div.cc-more');
  let kind = '';
  let offset = 0;
  let items: FeedItem[] = [];
  const icon = (a: string) => a.startsWith('wallet') ? 'cash' : a.startsWith('licence') ? 'licence' : a.startsWith('promo') ? 'promo' : a.startsWith('forum') ? 'forum' : a.startsWith('role') ? 'crown' : a.startsWith('account') ? 'lock' : 'audit';
  const load = async (reset: boolean) => {
    if (reset) { offset = 0; items = []; out.replaceChildren(loading()); }
    try {
      const rows = await rpc<{ action: string; actor_username: string | null; target_user_id: string | null; before: unknown; after: unknown; reason: string | null; created_at: string }[]>(
        'admin_audit', { p_limit: 100, p_offset: offset, p_action: kind || null });
      offset += rows.length;
      items = items.concat(rows.map((r) => ({
        at: r.created_at, icon: icon(r.action), tone: (r.action.includes('revoke') || r.action.includes('remove') ? 'warn' : 'dim') as Tone,
        title: h('span', h('b', r.actor_username ?? 'System'), ': ', actionName(r.action).toLowerCase(), r.target_user_id ? h('span', ' \u00b7 ', h('a.cc-link', { href: `/admin/players/${r.target_user_id}` }, 'see the player')) : null),
        text: h('span', r.reason ? h('span', `\u201c${r.reason}\u201d `) : null, diff(r.before, r.after)),
      })));
      out.replaceChildren(timeline(items, 'Nothing logged yet.'));
      more.replaceChildren(...(rows.length === 100 ? [h('button.cc-btn', { type: 'button', on: { click: () => void load(false) } }, 'Show older')] : []));
    } catch (e) {
      out.replaceChildren(problem(e));
    }
  };
  void load(true);
  return h('div',
    h('p.cc-lede', 'Every change made in the control centre, and every role the system grants, newest first. Nobody can change or delete these.'),
    h('div.cc-toolbar', pills('Show', [['', 'Everything'], ['licence', 'Licences'], ['wallet', 'Cash and lives'], ['promo', 'Promo codes'], ['account', 'Account access'], ['role', 'Roles'], ['forum', 'Forum']], '', (v) => { kind = v; void load(true); })),
    out, more);
}
