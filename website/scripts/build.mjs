// Builds the Hard Graft website into website/dist.
//
//   1. Makes src/data/catalogue.generated.ts from the game's own music library (src/radio/library.ts and
//      audio.generated.ts), so a song added to the game is on Hard Graft Radio at the next build, with no
//      interface edits. Release dates and albums live in src/data/releases.json.
//   2. Compiles the TypeScript with tsc (no bundler, no runtime dependencies).
//   3. Copies the static shell, the fonts and the art the site uses out of the game's public folder.
//
// Audio is not copied: songs stream from the game's own deployment (see src/config.ts), so the 100+ MB of mp3s
// aren't uploaded twice. Run with COPY_AUDIO=1 to copy the songs into dist/audio instead.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as nodeModule from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const site = resolve(here, '..');
const repo = resolve(site, '..');
const pub = join(repo, 'public');
const dist = join(site, 'dist');

function run(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} failed`);
}

// ---------------------------------------------------------------- 1. catalogue from the game's library
async function makeCatalogue() {
  const tmp = join(site, '.catalogue-tmp');
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  let TRACKS, RADIO_AUDIO;
  if (nodeModule.stripTypeScriptTypes) {
    // Node strips the type annotations itself (Node 22.13+).
    for (const name of ['library', 'audio.generated']) {
      const ts = readFileSync(join(repo, 'src/radio', name + '.ts'), 'utf8');
      const js = nodeModule.stripTypeScriptTypes(ts).replace(/from '\.\/audio\.generated'/g, "from './audio.generated.mjs'");
      writeFileSync(join(tmp, name + '.mjs'), js);
    }
    ({ TRACKS } = await import(pathToFileURL(join(tmp, 'library.mjs')).href));
    ({ RADIO_AUDIO } = await import(pathToFileURL(join(tmp, 'audio.generated.mjs')).href));
  } else {
    // Older Node: let the game's own tsx read the TypeScript and hand the data over as JSON.
    const out = join(tmp, 'tracks.json');
    writeFileSync(join(tmp, 'dump.ts'), `import { TRACKS } from ${JSON.stringify(join(repo, 'src/radio/library.ts'))};
import { RADIO_AUDIO } from ${JSON.stringify(join(repo, 'src/radio/audio.generated.ts'))};
import { writeFileSync } from 'node:fs';
writeFileSync(${JSON.stringify(out)}, JSON.stringify({ TRACKS, RADIO_AUDIO }));`);
    run('npx', ['tsx', join(tmp, 'dump.ts')], repo);
    ({ TRACKS, RADIO_AUDIO } = JSON.parse(readFileSync(out, 'utf8')));
  }
  rmSync(tmp, { recursive: true, force: true });

  const releases = JSON.parse(readFileSync(join(site, 'src/data/releases.json'), 'utf8'));
  const tracks = TRACKS.map((t) => {
    const r = releases.tracks[t.id] ?? {};
    const duration = RADIO_AUDIO[t.file]?.duration ?? 0;
    return {
      id: t.id, title: t.title, artist: t.artist, audio: t.file, art: t.art, genre: t.genre,
      explicit: t.explicit, station: !!t.radio, fromGame: !!t.game,
      duration: Math.round(duration * 10) / 10, gain: RADIO_AUDIO[t.file]?.gain ?? 1,
      released: r.released ?? null, album: r.album ?? null,
      // Playable only when the game has the file and knows its length.
      playable: duration > 0,
    };
  });
  const body = `/* Made by scripts/build.mjs from the game's src/radio/library.ts. Don't edit by hand: add the song to the
 * game's library (docs/RADIO.md), or its release date and album to src/data/releases.json, then build. */
import type { CatalogueData } from '../radio/types';

export const CATALOGUE: CatalogueData = ${JSON.stringify({ tracks, albums: releases.albums, artists: releases.artists, playlists: releases.playlists }, null, 2)};
`;
  writeFileSync(join(site, 'src/data/catalogue.generated.ts'), body);
  console.log(`catalogue: ${tracks.length} tracks (${tracks.filter((t) => t.playable).length} playable)`);
  return tracks;
}

// ---------------------------------------------------------------- 3. static files
function copyStatic(tracks) {
  cpSync(join(site, 'static'), dist, { recursive: true });
  const fonts = ['BigShoulders.woff', 'BigShouldersStencil.woff', 'Inter-Regular.woff', 'Inter-SemiBold.woff', 'Inter-Bold.woff'];
  mkdirSync(join(dist, 'fonts'), { recursive: true });
  for (const f of fonts) cpSync(join(pub, 'fonts', f), join(dist, 'fonts', f));
  for (const f of readdirSync(join(pub, 'fonts')).filter((n) => n.startsWith('OFL-'))) cpSync(join(pub, 'fonts', f), join(dist, 'fonts', f));
  cpSync(join(pub, 'art/radio'), join(dist, 'art/radio'), { recursive: true });
  mkdirSync(join(dist, 'art/icons'), { recursive: true });
  for (const f of ['apple-touch-icon.png', 'favicon-32.png', 'favicon-64.png']) {
    if (existsSync(join(pub, 'icons', f))) cpSync(join(pub, 'icons', f), join(dist, 'art/icons', f));
  }
  if (process.env.COPY_AUDIO === '1') {
    for (const t of tracks) if (t.playable) cpSync(join(pub, t.audio), join(dist, t.audio));
    console.log('audio: copied into dist');
  }
}

rmSync(dist, { recursive: true, force: true });
const tracks = await makeCatalogue();
run('tsc', ['-p', 'tsconfig.json'], site);
copyStatic(tracks);
console.log('built website/dist');
