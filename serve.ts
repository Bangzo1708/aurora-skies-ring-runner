// serve.ts — tiny static server for play-testing Aurora Skies locally.
// Usage: node serve.ts [port]   then open the printed address in a browser.
// Standard library only; serves game/ and nothing outside it.
import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), 'game');
const port = Number(process.argv[2] || 8080);
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

const server = createServer((request, response) => {
  const urlPath = decodeURIComponent((request.url || '/').split('?')[0]);
  const relative = normalize(urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, ''));
  if (relative.startsWith('..')) {
    response.writeHead(403).end('outside game/');
    return;
  }
  const filePath = join(root, relative);
  try {
    if (!statSync(filePath).isFile()) throw new Error('not a file');
    response.writeHead(200, {
      'content-type': MIME[extname(filePath)] || 'application/octet-stream',
      'cache-control': 'no-store',
    });
    response.end(readFileSync(filePath));
  } catch {
    response.writeHead(404).end('not found: ' + relative);
  }
});
server.listen(port, () => {
  console.log('Aurora Skies serving game/ on port ' + port + ' — add ?shot=1..4 for the screenshot scenes');
});
