/**
 * The colour a collection's header is washed in, taken from its cover the way Spotify does: the cover's small
 * copy (same origin, so the canvas can read it) is averaged, ignoring near-black and near-white, then darkened
 * enough that white type on it stays readable.
 */
const cache = new Map<string, string>();

export function tintOf(src: string): Promise<string> {
  const hit = cache.get(src);
  if (hit) return Promise.resolve(hit);
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = c.height = 24;
        const g = c.getContext('2d', { willReadFrequently: true })!;
        g.drawImage(img, 0, 0, 24, 24);
        const d = g.getImageData(0, 0, 24, 24).data;
        let r = 0, gr = 0, b = 0, n = 0;
        for (let i = 0; i < d.length; i += 4) {
          const max = Math.max(d[i], d[i + 1], d[i + 2]);
          const min = Math.min(d[i], d[i + 1], d[i + 2]);
          if (max < 40 || min > 225) continue;
          // Colourful pixels count more, so a red cover on black reads red, not brown.
          const w = 1 + (max - min) / 40;
          r += d[i] * w; gr += d[i + 1] * w; b += d[i + 2] * w; n += w;
        }
        if (!n) return done('rgb(64, 64, 64)');
        let [R, G, B] = [r / n, gr / n, b / n];
        const peak = Math.max(R, G, B);
        const k = peak > 150 ? 150 / peak : 1;
        [R, G, B] = [R * k, G * k, B * k].map((v) => Math.round(v));
        done(`rgb(${R}, ${G}, ${B})`);
      } catch {
        done('rgb(64, 64, 64)');
      }
    };
    img.onerror = () => done('rgb(64, 64, 64)');
    img.src = src;
    function done(v: string) {
      cache.set(src, v);
      resolve(v);
    }
  });
}
