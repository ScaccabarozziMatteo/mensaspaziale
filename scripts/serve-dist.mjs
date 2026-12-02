import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';

const root = resolve('dist/mensaspaziale/browser');
const indexPath = resolve(root, 'index.html');
const port = Number(process.env['PORT'] ?? 4173);
const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
    const requestedPath = resolve(root, `.${pathname}`);

    if (requestedPath !== root && !requestedPath.startsWith(`${root}${sep}`)) {
      response.writeHead(403).end('Forbidden');
      return;
    }

    let filePath = requestedPath;
    try {
      if ((await stat(filePath)).isDirectory()) {
        filePath = resolve(filePath, 'index.html');
      }
    } catch {
      filePath = indexPath;
    }

    const body = await readFile(filePath);
    const extension = extname(filePath);
    response.writeHead(200, {
      'Content-Type': mimeTypes[extension] ?? 'application/octet-stream',
      'Cache-Control':
        extension === '.html' || filePath.endsWith('/ngsw.json')
          ? 'no-cache'
          : 'public, max-age=31536000, immutable',
    });
    response.end(body);
  } catch {
    response.writeHead(500).end('Unable to serve the production build');
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Serving production build at http://127.0.0.1:${port}`);
});
