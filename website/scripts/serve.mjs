// A small static server for website/dist with the same fallback Vercel uses (any page path → index.html).
// Locally, /audio/* and anything else the site doesn't have (the game's /icons, /art…) come from the game's public
// folder, as they do on the merged deployment, so the site plays its music and shows the game's icons offline.
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(site, 'dist');
const pub = resolve(site, '../public');
const port = Number(process.env.PORT ?? 4173);

// The headers the deployment sends on every page (the root vercel.json), so a local check runs under the same
// Content-Security-Policy as the live site. Only what makes sense on plain http locally: no HSTS, and no
// upgrade-insecure-requests (it would send localhost's own files to https).
const vercel = resolve(site, '../vercel.json');
const HEADERS = {};
if (existsSync(vercel) && process.env.NO_CSP !== '1') {
  for (const rule of JSON.parse(readFileSync(vercel, 'utf8')).headers ?? []) {
    if (rule.source !== '/(.*)') continue;
    for (const { key, value } of rule.headers) {
      if (key === 'Strict-Transport-Security') continue;
      HEADERS[key] = key === 'Content-Security-Policy' ? value.replace(/;\s*upgrade-insecure-requests/, '') : value;
    }
  }
}
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff': 'font/woff',
  '.mp3': 'audio/mpeg', '.txt': 'text/plain', '.xml': 'application/xml', '.webmanifest': 'application/manifest+json',
};

function send(res, file, req) {
  const size = statSync(file).size;
  const type = TYPES[extname(file)] ?? 'application/octet-stream';
  const range = req.headers.range;
  if (range && type === 'audio/mpeg') {
    const [a, b] = range.replace('bytes=', '').split('-');
    const start = Number(a);
    const end = b ? Number(b) : size - 1;
    res.writeHead(206, { ...HEADERS, 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 });
    createReadStream(file, { start, end }).pipe(res);
    return;
  }
  res.writeHead(200, { ...HEADERS, 'Content-Type': type, 'Content-Length': size, 'Accept-Ranges': 'bytes' });
  createReadStream(file).pipe(res);
}

createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
  const safe = normalize(path).replace(/^(\.\.[/\\])+/, '');
  const root = safe.startsWith('/audio/') ? pub : dist;
  const file = join(root, safe);
  if (file.startsWith(root) && existsSync(file) && statSync(file).isFile()) return send(res, file, req);
  // On Vercel the site is merged into the game's build, so the game's own files (/icons, /art…) are there too.
  const game = join(pub, safe);
  if (game.startsWith(pub) && existsSync(game) && statSync(game).isFile()) return send(res, game, req);
  if (extname(safe)) { res.writeHead(404).end('Not found'); return; }
  send(res, join(dist, 'index.html'), req);
}).listen(port, () => console.log(`Hard Graft website on http://localhost:${port}`));
