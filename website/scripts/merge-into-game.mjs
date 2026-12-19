// Puts the website and the game on one deployment (run by `npm run build:site` at the repo root, which Vercel
// uses through the root vercel.json):
//
//   /            the website (website/dist)
//   /play        the game (Vite's dist/index.html moved to dist/play/index.html; its assets stay at /assets,
//                /audio, /models and so on, which the built page already asks for by absolute path)
//
// Local development is unchanged: `npm run dev` still serves the game at /, and CI's `npx vite build` still
// builds the game alone. Only this step changes what the deployment serves.
import { cpSync, existsSync, mkdirSync, readdirSync, renameSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repo = resolve(site, '..');
const game = join(repo, 'dist');
const web = join(site, 'dist');

if (!existsSync(join(game, 'index.html'))) throw new Error('Build the game first (vite build): dist/index.html is missing.');
if (!existsSync(join(web, 'index.html'))) throw new Error('Build the website first: website/dist/index.html is missing.');

mkdirSync(join(game, 'play'), { recursive: true });
renameSync(join(game, 'index.html'), join(game, 'play', 'index.html'));

// The website's own files. Fonts and song covers are already in the game's output (the same files, from
// public/), so those folders only add what's missing (the site's favicons), never overwriting the game's.
for (const name of readdirSync(web)) {
  if (name === 'fonts' || name === 'art') {
    cpSync(join(web, name), join(game, name), { recursive: true, force: false, errorOnExist: false });
    continue;
  }
  if (existsSync(join(game, name)) && name !== 'index.html' && name !== 'robots.txt') {
    throw new Error(`The website and the game both have /${name}: rename one before merging.`);
  }
  cpSync(join(web, name), join(game, name), { recursive: true });
}
console.log('merged: website at /, game at /play');
