import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, relative, resolve } from 'node:path';

const dist = resolve(import.meta.dirname, '..', 'dist');
const site = new URL(process.env.PUBLIC_SITE_URL || 'http://localhost/');
const base = site.pathname.endsWith('/') ? site.pathname : `${site.pathname}/`;
const port = Number(process.env.PREVIEW_PORT || 4173);
const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ics': 'text/calendar; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
  '.woff': 'font/woff',
  '.xml': 'application/xml; charset=utf-8',
};

const missingPage = await readFile(resolve(dist, '404.html')).catch(() => {
  throw new Error('Run npm run build before starting the preview');
});

createServer(async (request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  try {
    const { pathname } = new URL(request.url, 'http://localhost/');
    if (!pathname.startsWith(base)) throw new Error('Path outside site');
    const route = decodeURIComponent(pathname.slice(base.length));
    const file = resolve(dist, extname(route) ? route : `${route || '.'}/index.html`);
    if (relative(dist, file).startsWith('..')) throw new Error('Path outside site');
    const content = await readFile(file);
    response.writeHead(200, { 'Content-Type': contentTypes[extname(file)] || 'application/octet-stream' });
    response.end(request.method === 'HEAD' ? undefined : content);
  } catch {
    response.writeHead(404, { 'Content-Type': contentTypes['.html'] });
    response.end(request.method === 'HEAD' ? undefined : missingPage);
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`Preview at http://127.0.0.1:${port}${base}`);
});
