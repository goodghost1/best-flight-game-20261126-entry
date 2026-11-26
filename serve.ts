// Tiny static server for playtesting Merapi Sky Run locally:
//   node serve.ts
// then open http://localhost:8080 (game/) in a desktop browser.
// Serves only files under this directory; no network requests are made.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost:8080');
    let path = decodeURIComponent(url.pathname);
    if (path === '/') path = '/game/index.html';
    if (path.endsWith('/')) path += 'index.html';
    const file = normalize(join(here, path));
    if (!file.startsWith(here)) {
      res.writeHead(403);
      res.end('forbidden');
      return;
    }
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
});

server.listen(8080, () => {
  console.log('Merapi Sky Run at http://localhost:8080');
});
