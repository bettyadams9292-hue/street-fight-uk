/**
 * The full game's pictures, cut together as a reel: each has its own camera move, and one gives way to the next as a
 * shutter goes up. The big frame plays; the small ones under it are its chapters, and pressing one goes there. It
 * plays only while it's on screen and has a pause button. With reduced motion it's the five pictures, as they are.
 */
import { h, icon } from '../lib/dom.js';
import { moving } from '../lib/motion.js';

export interface Shot { src: string; caption: string; width: number; height: number; /** More of the same place, from the news article. */ also?: string[] }

/** Camera moves, from and to: push in, track, drift. Small, because the pictures are. */
const MOVES: [string, string][] = [
  ['scale(1.02)', 'scale(1.13)'],
  ['scale(1.12) translate(2.6%, 0)', 'scale(1.12) translate(-2.6%, 0)'],
  ['scale(1.14) translate(0, 2%)', 'scale(1.03)'],
  ['scale(1.12) translate(-2.4%, 1%)', 'scale(1.12) translate(2.4%, -1%)'],
];
const HOLD = 3600;

export function reel(shots: Shot[], disposers: (() => void)[]): HTMLElement {
  const words = shots.map((s) => h('span', s.caption));
  const items = shots.map((s, i) => h('li', h('img', { src: s.src, alt: s.caption, width: s.width, height: s.height, loading: 'lazy', decoding: 'async' }), words[i]));
  const list = h('ul.full-shots', items);
  if (!moving()) return list;

  const screen = h('div.reel', { 'aria-hidden': 'true' });
  items[0].append(screen);
  let at = -1, frame = 0, timer = 0, playing = false, held = false, count = 0;
  let camera: Animation | null = null;

  const bars = shots.map(() => h('i.reel-bar', { 'aria-hidden': 'true' }));
  const buttons = shots.map((s, i) => h('button.reel-go', { type: 'button', 'aria-label': s.caption, on: { click: () => { hold(false); void show(i); } } }));
  items.forEach((li, i) => li.append(buttons[i], bars[i]));

  const pauseB = h('button.icon-btn.reel-pause', { type: 'button', 'aria-label': 'Pause the pictures', on: { click: () => hold(!held) } }, icon('pause', 20));
  items[0].append(pauseB);

  const pics = (i: number) => [shots[i].src, ...(shots[i].also ?? [])];
  const run = () => {
    const go = playing && !held && !document.hidden;
    clearTimeout(timer);
    if (camera) go ? camera.play() : camera.pause();
    list.classList.toggle('playing', go);
    if (go) timer = window.setTimeout(next, Math.max(300, HOLD - Number(camera?.currentTime ?? 0)));
  };
  const hold = (yes: boolean) => {
    held = yes;
    pauseB.replaceChildren(icon(yes ? 'play' : 'pause', 20));
    pauseB.setAttribute('aria-label', yes ? 'Play the pictures' : 'Pause the pictures');
    run();
  };
  const next = () => void (frame + 1 < pics(at).length ? show(at, frame + 1) : show((at + 1) % shots.length));

  async function show(i: number, f = 0): Promise<void> {
    const mine = ++count;
    clearTimeout(timer);
    const img = h('img', { src: pics(i)[f], alt: '', decoding: 'async' }) as HTMLImageElement;
    await img.decode().catch(() => {});
    if (mine !== count) return;
    const cut = i !== at;
    const old = screen.lastElementChild as HTMLElement | null;
    const layer = h('div.reel-shot', img);
    const [from, to] = MOVES[(i + f) % MOVES.length];
    camera = img.animate([{ transform: from }, { transform: to }], { duration: HOLD + 1200, fill: 'both', easing: 'linear' });
    if (cut) {
      // A new place: the old picture goes up like a shutter and the new one's behind it.
      screen.prepend(layer);
      if (old) void old.animate([{ transform: 'none' }, { transform: 'translateY(-101%)' }], { duration: 720, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' }).finished.then(() => old.remove(), () => {});
      items.forEach((li, j) => li.classList.toggle('on', j === i));
      bars.forEach((b, j) => (b.style.transform = j === i ? '' : 'scaleX(0)'));
      words[0].textContent = shots[i].caption;
      words[0].animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 260, fill: 'backwards', easing: 'ease-out' });
    } else {
      // The same place from somewhere else: a dissolve.
      screen.append(layer);
      void layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 800, easing: 'ease' }).finished.then(() => old?.remove(), () => {});
    }
    at = i; frame = f;
    const n = pics(i).length;
    bars[i].animate([{ transform: `scaleX(${f / n})` }, { transform: `scaleX(${(f + 1) / n})` }], { duration: HOLD, fill: 'both', easing: 'linear' });
    run();
  }

  const io = new IntersectionObserver(([e]) => {
    playing = e.isIntersecting;
    if (playing && at < 0) void show(0); else run();
  }, { threshold: 0.35 });
  io.observe(items[0]);
  const onHide = () => run();
  document.addEventListener('visibilitychange', onHide);
  disposers.push(() => { io.disconnect(); clearTimeout(timer); count++; document.removeEventListener('visibilitychange', onHide); });
  return list;
}
