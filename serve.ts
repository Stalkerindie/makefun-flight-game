// Local preview server for Skylark Run. It serves only game/ on localhost so the
// entry can be play-tested and photographed without a build step or network assets.
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const gameRoot = resolve(fileURLToPath(new URL('./game', import.meta.url)));
const argv = process.argv.slice(2);
const portFlag = argv.indexOf('--port');
const parsedPort = portFlag >= 0 ? Number(argv[portFlag + 1]) : 8080;
const port = Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort < 65536 ? parsedPort : 8080;

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
};

function sendText(response: import('node:http').ServerResponse, status: number, text: string): void {
  response.writeHead(status, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
  response.end(text);
}

createServer((request, response) => {
  let pathname = '/';
  try {
    pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
  } catch {
    sendText(response, 400, 'bad request');
    return;
  }
  if (pathname === '/' || pathname.endsWith('/')) pathname += 'index.html';
  const candidate = resolve(join(gameRoot, normalize(pathname)));
  if (candidate !== gameRoot && !candidate.startsWith(gameRoot + sep)) {
    sendText(response, 403, 'forbidden');
    return;
  }
  let size = 0;
  try {
    const info = statSync(candidate);
    if (!info.isFile()) throw new Error('not a file');
    size = info.size;
  } catch {
    sendText(response, 404, 'not found');
    return;
  }
  response.writeHead(200, {
    'content-type': types[extname(candidate).toLowerCase()] ?? 'application/octet-stream',
    'content-length': size,
    'cache-control': 'no-store',
  });
  createReadStream(candidate).pipe(response);
}).listen(port, '127.0.0.1', () => {
  console.log(`Skylark Run preview: http://localhost:${port}`);
});
