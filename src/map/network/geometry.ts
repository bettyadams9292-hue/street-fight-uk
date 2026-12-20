/** Plane geometry for the road network: points, polylines, polygons, a spatial grid. Pure, no three.js. */

export type V = [number, number];

export const dist = (a: V, b: V): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const lerp = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1]];
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1]];
export const mul = (a: V, k: number): V => [a[0] * k, a[1] * k];
export const norm = (a: V): V => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; };
export const perp = (a: V): V => [-a[1], a[0]];

/** A smooth curve through control points (centripetal-ish Catmull-Rom), as a polyline. */
export function smooth(c: V[], step = 12): V[] {
  if (c.length < 3) return resample(c, step);
  const out: V[] = [];
  for (let i = 0; i < c.length - 1; i++) {
    const p0 = c[Math.max(0, i - 1)], p1 = c[i], p2 = c[i + 1], p3 = c[Math.min(c.length - 1, i + 2)];
    const n = Math.max(2, Math.ceil(dist(p1, p2) / step));
    for (let s = 0; s < n; s++) {
      const t = s / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)) as V);
    }
  }
  out.push(c[c.length - 1]);
  return out;
}

/** Points every `step` along a polyline (keeps both ends). */
export function resample(pts: V[], step: number): V[] {
  const out: V[] = [pts[0]];
  let carry = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], l = dist(a, b);
    let t = step - carry;
    while (t < l) { out.push(lerp(a, b, t / l)); t += step; }
    carry = l - (t - step);
  }
  const last = pts[pts.length - 1];
  if (dist(out[out.length - 1], last) > 1e-6) out.push(last);
  return out;
}

export const length = (pts: V[]): number => pts.reduce((n, p, i) => (i ? n + dist(pts[i - 1], p) : 0), 0);

export function segDist(p: V, a: V, b: V): number {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

export function lineDist(p: V, line: V[]): number {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) best = Math.min(best, segDist(p, line[i], line[i + 1]));
  return best;
}

export function inPoly(p: V, poly: V[]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** Where segments ab and cd cross, as t along ab, or null. */
export function cross(a: V, b: V, c: V, d: V): { t: number; u: number; at: V } | null {
  const r = sub(b, a), s = sub(d, c);
  const den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-9) return null;
  const q = sub(c, a);
  const t = (q[0] * s[1] - q[1] * s[0]) / den, u = (q[0] * r[1] - q[1] * r[0]) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { t, u, at: add(a, mul(r, t)) };
}

/** Sutherland–Hodgman: `subject` clipped to the convex `clip`. */
export function clipConvex(subject: V[], clip: V[]): V[] {
  let out = subject;
  const area = clip.reduce((s, p, i) => { const q = clip[(i + 1) % clip.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  const inside = (p: V, a: V, b: V) => ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) * Math.sign(area) >= 0;
  for (let i = 0; i < clip.length && out.length; i++) {
    const a = clip[i], b = clip[(i + 1) % clip.length]; const input = out; out = [];
    for (let j = 0; j < input.length; j++) {
      const p = input[j], q = input[(j + 1) % input.length];
      const pin = inside(p, a, b), qin = inside(q, a, b);
      if (pin) out.push(p);
      if (pin !== qin) {
        const den = (p[0] - q[0]) * (a[1] - b[1]) - (p[1] - q[1]) * (a[0] - b[0]);
        const t = ((p[0] - a[0]) * (a[1] - b[1]) - (p[1] - a[1]) * (a[0] - b[0])) / den;
        out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
      }
    }
  }
  return out;
}

/** Offset a polyline sideways by d (left of travel for d > 0). */
export function offset(pts: V[], d: number): V[] {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    return add(p, mul(perp(norm(sub(b, a))), d));
  });
}

/** A uniform grid of segments, for fast "what's near here" questions. */
export class SegGrid<T> {
  private cells = new Map<string, { a: V; b: V; item: T }[]>();
  constructor(private size = 64) {}
  add(a: V, b: V, item: T): void {
    const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
    for (let x = Math.floor(x0 / this.size); x <= Math.floor(x1 / this.size); x++)
      for (let y = Math.floor(y0 / this.size); y <= Math.floor(y1 / this.size); y++) {
        const k = `${x},${y}`; const c = this.cells.get(k) ?? []; c.push({ a, b, item }); this.cells.set(k, c);
      }
  }
  addLine(pts: V[], item: T): void { for (let i = 0; i < pts.length - 1; i++) this.add(pts[i], pts[i + 1], item); }
  near(p: V, r: number): { a: V; b: V; item: T }[] {
    const out = new Set<{ a: V; b: V; item: T }>();
    for (let x = Math.floor((p[0] - r) / this.size); x <= Math.floor((p[0] + r) / this.size); x++)
      for (let y = Math.floor((p[1] - r) / this.size); y <= Math.floor((p[1] + r) / this.size); y++)
        for (const s of this.cells.get(`${x},${y}`) ?? []) out.add(s);
    return [...out];
  }
  nearestDist(p: V, r: number, skip?: (item: T) => boolean): number {
    let best = Infinity;
    for (const s of this.near(p, r)) if (!skip?.(s.item)) best = Math.min(best, segDist(p, s.a, s.b));
    return best;
  }
}

/** A deterministic random number source (the town is the same every session). */
export function rng(seed: number): () => number {
  let s = seed % 2147483647; if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
