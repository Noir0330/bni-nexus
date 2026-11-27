import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number.parseInt(process.env.PORT ?? '4173', 10);
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4',
  '.ics': 'text/calendar; charset=utf-8', '.mp3': 'audio/mpeg',
};

const server = createServer(async (request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end(); return;
  }
  let relative;
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  } catch {
    response.writeHead(400).end('Bad request'); return;
  }
  // Only public page assets are served; source docs and Git metadata stay local.
  if (relative !== 'index.html' && !relative.startsWith('assets/')) {
    response.writeHead(404).end('Not found'); return;
  }
  if (relative.split('/').some((segment) => segment.startsWith('.'))) {
    response.writeHead(403).end('Forbidden'); return;
  }
  const filename = path.resolve(root, relative);
  if (!filename.startsWith(root + path.sep)) {
    response.writeHead(403).end('Forbidden'); return;
  }
  try {
    const info = await stat(filename);
    if (!info.isFile()) throw new Error('Not a file');
    response.writeHead(200, {
      'Content-Type': types[path.extname(filename)] ?? 'application/octet-stream',
      'Content-Length': info.size,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    if (request.method === 'HEAD') response.end();
    else createReadStream(filename).on('error', () => response.destroy()).pipe(response);
  } catch {
    response.writeHead(404).end('Not found');
  }
});
server.on('error', (error) => { console.error(error.message); process.exitCode = 1; });
server.listen(port, '127.0.0.1', () => console.log(`Invitation preview: http://127.0.0.1:${port}`));
