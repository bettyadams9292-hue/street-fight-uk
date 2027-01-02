/**
 * /admin/team: GRAFT LINK, the team's board. Who's working with Claude, whose Claude is waiting on them, and what
 * Unity's up to, sent by each PC to the GRAFT LINK relay (a separate Supabase project from the site's: its host has to
 * be in connect-src, vercel.json). Being an admin gets you to this page; the board's own key gets you the board. The key
 * is typed in once per browser and kept there. It's never in this repo, which is public.
 */
import { h } from '../lib/dom.js';

const RELAY = 'https://hfelpqfoskursqakplxd.supabase.co/functions/v1/graft-link';
const STORE = 'hg.graftlink';

type State = 'working' | 'waiting' | 'blocked' | 'stuck' | 'finished' | 'idle' | 'quiet' | 'off' | 'paused';
interface Person {
  id: string; name: string; state: State; task: string | null; activity: string | null; since: string | null; seen: string | null; others: number;
  unity: { open: boolean; broken: string | null; build: { state: 'building' | 'built' | 'failed'; detail: string | null; at: string } | null };
}
interface Entry { person: string; source: string; state: string; detail: string | null; at: string }
interface Board { now: string; people: Person[]; log: Entry[] }

const WORDS: Record<State, string> = {
  working: 'Grafting', waiting: 'Waiting on them', blocked: 'Blocked', stuck: 'Stopped', finished: 'Done',
  idle: 'Open, nothing on', quiet: 'Gone quiet', off: 'Not in', paused: 'Not sharing',
};
const CALL: State[] = ['waiting', 'blocked', 'stuck'];

const savedKey = () => { try { return localStorage.getItem(STORE) ?? ''; } catch { return ''; } };
const keepKey = (k: string) => { try { if (k) localStorage.setItem(STORE, k); else localStorage.removeItem(STORE); } catch { /* private browsing: asked again next time */ } };

export function graftLinkView(): HTMLElement {
  const root = h('div.gl');
  let key = savedKey();
  let data: Board | null = null;
  let skew = 0;
  let timer = 0;
  let shown = false;

  const ago = (t: string | null) => {
    if (!t) return '';
    const s = Math.max(0, (Date.now() + skew - Date.parse(t)) / 1000);
    if (s < 50) return 'just now';
    if (s < 3000) return `${Math.max(1, Math.round(s / 60))} min ago`;
    if (s < 79200) return `${Math.max(1, Math.round(s / 3600))} h ago`;
    return new Date(t).toLocaleDateString('en-GB', { weekday: 'long' });
  };
  const clock = (t: string) => new Date(t).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' });

  const person = (p: Person) => {
    const on = p.state !== 'off' && p.state !== 'paused';
    const line = p.state === 'working' ? `${p.activity ?? 'Cracking on'}, ${ago(p.seen)}`
      : p.state === 'quiet' ? `No word for a while. Last heard ${ago(p.seen)}`
      : on && p.since ? [p.activity, ago(p.since)].filter(Boolean).join(', ') : '';
    const u = p.unity;
    const unity: (Node | string)[] = [u.open ? 'Unity\u2019s open' : 'Unity\u2019s shut'];
    if (u.open && u.broken) unity.push('. ', h('span.gl-bad', `The code won\u2019t compile: ${u.broken}`));
    if (u.build) unity.push('. ', u.build.state === 'building' ? 'Building now' : u.build.state === 'built' ? `Last build worked, ${ago(u.build.at)}`
      : h('span.gl-bad', `Last build failed or was cancelled, ${ago(u.build.at)}`));
    const tone = p.state === 'working' ? '.on' : p.state === 'waiting' ? '.wait' : CALL.includes(p.state) ? '.bad' : '';
    return h(`article.cc-panel.gl-person${tone}`,
      h('h2', p.name),
      h('div',
        h('p.gl-state', WORDS[p.state]),
        on && p.task ? h('p.gl-task', p.task) : null,
        line ? h('p.gl-line', line, p.others ? `. ${p.others} more on the go` : '') : null,
        p.state === 'paused' ? null : h('p.gl-line', unity)));
  };
  const entry = (e: Entry, names: Map<string, string>) => {
    const job = e.detail ?? 'a job';
    const claude = e.source !== 'unity';
    const say = claude
      ? ({ working: `\u2019s Claude started: ${job}`, finished: `\u2019s Claude finished: ${job}`, waiting: '\u2019s Claude needs an answer', blocked: `\u2019s Claude is blocked${e.detail ? `: ${e.detail}` : ''}`, stuck: '\u2019s Claude stopped on an error' } as Record<string, string>)[e.state]
      : ({ building: ' started a build', built: '\u2019s build worked', failed: '\u2019s build failed or was cancelled', broken: `\u2019s code stopped compiling${e.detail ? `: ${e.detail}` : ''}`, clean: '\u2019s code compiles again' } as Record<string, string>)[e.state];
    return h('li', h('span', h('b', names.get(e.person) ?? e.person), say ?? ` ${e.state}`), h('time', { datetime: e.at }, clock(e.at)));
  };

  const draw = (lost: boolean) => {
    if (!data) { root.replaceChildren(h('div.cc-alert.warn', { role: 'alert' }, h('div', h('b', 'Can\u2019t reach the relay'), h('p', 'Trying again shortly.')))); return; }
    const names = new Map(data.people.map((p) => [p.id, p.name]));
    const wanted = data.people.filter((p) => CALL.includes(p.state));
    const summary = wanted.length ? `${wanted.map((p) => p.name).join(' and ')}: your Claude needs you.`
      : data.people.some((p) => p.state === 'working') ? 'Nobody\u2019s waiting on anybody.' : 'Nobody\u2019s got a job on.';
    root.replaceChildren(
      lost ? h('div.cc-alert.warn', { role: 'alert' }, h('div', h('b', 'Lost the relay'), h('p', `Trying again. This is how it was ${ago(data.now)}.`))) : h('p.cc-lede', { role: 'status' }, summary),
      h('div.gl-people', data.people.map(person)),
      h('section.cc-panel', h('header.cc-panel-head', h('h2', 'What\u2019s gone on')),
        data.log.length ? h('ol.gl-log', data.log.slice(0, 15).map((e) => entry(e, names))) : h('p.gl-line', 'Nothing yet. It fills up once somebody starts a job.')),
      h('button.cc-btn', { type: 'button', on: { click: () => { key = ''; keepKey(''); gate(); } } }, 'Forget the key on this device'));
  };

  const gate = (wrong = false) => {
    clearTimeout(timer);
    data = null;
    const input = h('input.cc-input', { type: 'password', autocomplete: 'off', required: true }) as HTMLInputElement;
    root.replaceChildren(h('section.cc-panel.gl-gate',
      h('form', { on: { submit: (e: Event) => { e.preventDefault(); key = input.value.trim(); void load(); } } },
        h('label.cc-field', h('span.cc-label', 'Board key'), input, h('small.cc-hint', 'You only put it in once on each device.')),
        wrong ? h('p.gl-bad', { role: 'alert' }, 'That key doesn\u2019t work. Check you\u2019ve got all of it.') : null,
        h('button.cc-btn.primary', { type: 'submit' }, 'Open the board'))));
  };

  const load = async () => {
    clearTimeout(timer);
    // Left the page: stop for good.
    if (root.isConnected) shown = true; else if (shown) return;
    if (!key) { gate(); return; }
    const asked = key;
    let lost = false;
    try {
      const r = await fetch(`${RELAY}/board`, { headers: { Authorization: `Bearer ${asked}` }, cache: 'no-store', signal: AbortSignal.timeout(12000) });
      if (asked !== key) return;
      if (r.status === 401) { key = ''; keepKey(''); gate(true); return; }
      if (!r.ok) throw new Error(String(r.status));
      data = await r.json() as Board;
      skew = Date.parse(data.now) - Date.now();
      keepKey(asked);
    } catch { lost = true; }
    if (asked !== key) return;
    draw(lost);
    const busy = lost || !data || data.people.some((p) => p.state === 'working' || CALL.includes(p.state) || p.unity.open);
    if (!document.hidden) timer = window.setTimeout(() => void load(), busy ? 10000 : 60000);
  };
  const back = () => {
    if (shown && !root.isConnected) { document.removeEventListener('visibilitychange', back); clearTimeout(timer); return; }
    if (document.hidden) clearTimeout(timer); else if (key) void load();
  };
  document.addEventListener('visibilitychange', back);
  void load();
  return root;
}
