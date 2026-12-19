// Makes the site's responsive image set from Leeko's art in the game's public folder, into static/img/.
// Run by hand when the art changes (needs `sharp`: `npm i -D sharp`, or a global install). The output is
// committed, so the normal build never needs sharp.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const req = createRequire(import.meta.url);
let sharp;
try { sharp = req('sharp'); } catch { sharp = createRequire('/opt/npm-tools/node_modules/')('sharp'); }

const site = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pub = resolve(site, '../public');
const out = join(site, 'static/img');
mkdirSync(out, { recursive: true });

const jobs = [];
for (let i = 1; i <= 4; i++) {
  for (const w of [640, 1024, 1672]) {
    jobs.push(sharp(join(pub, `art/menu/street-${i}.webp`)).resize({ width: w }).webp({ quality: w > 1100 ? 74 : 70 }).toFile(join(out, `street-${i}-${w}.webp`)));
  }
}
for (let i = 1; i <= 5; i++) {
  for (const h of [700, 1200]) {
    jobs.push(sharp(join(pub, `art/menu/fighter-${i}.webp`)).resize({ height: h }).webp({ quality: 76, alphaQuality: 90 }).toFile(join(out, `fighter-${i}-${h}.webp`)));
  }
}
for (const w of [480, 900]) {
  jobs.push(sharp(join(pub, 'icons/hg/logo.webp')).resize({ width: w }).webp({ quality: 86, alphaQuality: 95 }).toFile(join(out, `logo-${w}.webp`)));
}
// Cover thumbnails for track rows, the queue and the mini player (they show at 40–52 px).
import { readdirSync } from 'node:fs';
mkdirSync(join(out, 'covers'), { recursive: true });
for (const f of readdirSync(join(pub, 'art/radio')).filter((n) => n.endsWith('.webp'))) {
  jobs.push(sharp(join(pub, 'art/radio', f)).resize({ width: 128 }).webp({ quality: 72 }).toFile(join(out, 'covers', f)));
}
await Promise.all(jobs);
console.log(`made ${jobs.length} images in static/img`);
