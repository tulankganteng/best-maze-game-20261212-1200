// Serve game/ locally so the maze can be played in desktop Chrome:
//   node serve.ts   ->   http://localhost:8080
// Standard library only; the game itself makes no network requests.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), 'game');
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost');
  const relative = normalize(url.pathname === '/' ? 'index.html' : url.pathname.slice(1));
  if (relative.startsWith('..')) {
    response.writeHead(403).end('outside the garden');
    return;
  }
  try {
    const body = await readFile(join(root, relative));
    response.writeHead(200, { 'content-type': types[extname(relative)] ?? 'application/octet-stream' });
    response.end(body);
  } catch {
    response.writeHead(404).end('no such path in this maze');
  }
}).listen(8080, () => console.log('Lanterns of the Sunken Garden at http://localhost:8080'));
