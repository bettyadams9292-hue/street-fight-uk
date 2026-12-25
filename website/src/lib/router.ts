/**
 * Client-side routing over the History API. The page swaps; the shell (navigation, the radio player, the
 * footer) stays, so music keeps playing between pages. Vercel's rewrite (vercel.json) and scripts/serve.mjs send
 * every page path to index.html.
 */
import { reducedMotion } from './dom.js';
import { choreograph, swap } from './motion.js';

export interface PageMeta {
  title: string;
  description: string;
  /** Path of the social image, relative to the site. */
  image?: string;
}

export interface Page {
  el: HTMLElement;
  meta: PageMeta;
  /** Called when the page is swapped out (timers, observers). */
  dispose?: () => void;
}

type Params = Record<string, string>;
interface Route {
  pattern: RegExp;
  keys: string[];
  make: (p: Params) => Page;
  nav: string;
}

const routes: Route[] = [];
let current: Page | null = null;
let view: HTMLElement;
const listeners = new Set<(path: string, nav: string) => void>();

export function route(path: string, nav: string, make: (p: Params) => Page): void {
  const keys: string[] = [];
  const pattern = new RegExp('^' + path.replace(/:(\w+)/g, (_, k) => (keys.push(k), '([^/]+)')) + '/?$');
  routes.push({ pattern, keys, make, nav });
}

export function onNavigate(fn: (path: string, nav: string) => void): void {
  listeners.add(fn);
}

export function startRouter(outlet: HTMLElement, notFound: () => Page): void {
  view = outlet;
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element).closest('a');
    if (!a || a.target || a.hasAttribute('download')) return;
    const url = new URL(a.href, location.href);
    // Real pages outside the site (the game at /play) and files load normally.
    if (url.origin !== location.origin || url.pathname.match(/\.\w+$/) || url.pathname === '/play' || url.pathname.startsWith('/play/')) return;
    e.preventDefault();
    if (url.pathname === location.pathname && url.hash) {
      document.getElementById(url.hash.slice(1))?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' });
      return;
    }
    go(url.pathname + url.search + url.hash);
  });
  // Back and forward: a phone's own swipe already shows the page sliding, so ours keeps out of its way.
  addEventListener('popstate', (e) => ((e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition ? render(notFound, false) : turn(notFound, false)));
  render(notFound, false);
  fallback = notFound;
}

let fallback: () => Page;

export function go(path: string, replace = false): void {
  if (replace) history.replaceState(null, '', path);
  else history.pushState(null, '', path);
  // A replaced address is a redirect, not somebody going somewhere: no moving picture.
  if (replace) render(fallback, true); else turn(fallback, true);
}

/** The section of the site an address is in, for how its page arrives (motion.ts swap). */
const sectionOf = (path: string): string => routes.find((r) => r.pattern.test(path))?.nav ?? '';
let section = '';

function turn(notFound: () => Page, fresh: boolean): void {
  const to = sectionOf(location.pathname);
  const quick = to === section && ['community', 'music', 'account', 'admin'].includes(to);
  swap(() => render(notFound, fresh, true), quick ? 'fade' : 'shutter');
}

function render(notFound: () => Page, fresh: boolean, swapped = false): void {
  const path = location.pathname;
  let page: Page | null = null;
  let nav = '';
  for (const r of routes) {
    const m = path.match(r.pattern);
    if (!m) continue;
    const params: Params = {};
    r.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
    page = r.make(params);
    nav = r.nav;
    break;
  }
  page ??= notFound();
  current?.dispose?.();
  current = page;
  view.replaceChildren(page.el);
  view.classList.remove('enter');
  if (!swapped) {
    void view.offsetWidth;
    view.classList.add('enter');
  }
  setMeta(page.meta);
  if (fresh) {
    const hash = location.hash.slice(1);
    const target = hash ? document.getElementById(hash) : null;
    if (target) target.scrollIntoView();
    else scrollTo({ top: 0 });
    // Move focus to the new page's heading so keyboard and screen-reader users land on it.
    const h1 = view.querySelector('h1');
    if (h1) {
      h1.setAttribute('tabindex', '-1');
      h1.focus({ preventScroll: true });
    }
  }
  section = nav;
  for (const fn of listeners) fn(path, nav);
  choreograph(document.getElementById('app') ?? view);
}

function setMeta(m: PageMeta): void {
  document.title = m.title === 'Hard Graft' ? 'Hard Graft: the official site' : `${m.title} | Hard Graft`;
  const set = (sel: string, attr: string, val: string) => {
    let el = document.head.querySelector(sel) as HTMLMetaElement | null;
    if (!el) {
      el = document.createElement('meta');
      const [k, v] = sel.slice(5, -1).split('=');
      el.setAttribute(k, v.replace(/"/g, ''));
      document.head.appendChild(el);
    }
    el.setAttribute(attr, val);
  };
  const image = new URL(m.image ?? '/img/street-1-1672.webp', location.origin).href;
  set('meta[name="description"]', 'content', m.description);
  set('meta[property="og:title"]', 'content', document.title);
  set('meta[property="og:description"]', 'content', m.description);
  set('meta[property="og:image"]', 'content', image);
  set('meta[property="og:url"]', 'content', location.href);
  set('meta[name="twitter:title"]', 'content', document.title);
  set('meta[name="twitter:description"]', 'content', m.description);
  set('meta[name="twitter:image"]', 'content', image);
}
