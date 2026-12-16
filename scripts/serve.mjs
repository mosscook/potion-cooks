// Tiny static file server for local play and the browser tests.
//   node scripts/serve.mjs [root=src] [port=8080]
// ES modules do not load from file://, so open the pages through this.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.md': 'text/markdown; charset=utf-8' };

export function serve(root, port = 0) {
  const base = resolve(root);
  const server = createServer(async (req, res) => {
    try {
      let path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
      let file = join(base, path);
      if (!file.startsWith(base)) { res.writeHead(403).end(); return; }
      if ((await stat(file).catch(() => null))?.isDirectory()) file = join(file, 'index.html');
      // the Learn guide's article addresses (/learn/glow) are its one page, as worker/routes.js serves them
      else if (/^learn[/\\][a-z0-9-]+[/\\]?$/.test(path) && !(await stat(file).catch(() => null))) file = join(base, 'learn', 'index.html');
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
    } catch { res.writeHead(404).end('not found'); }
  });
  return new Promise(ok => server.listen(port, '127.0.0.1', () => ok({ server, port: server.address().port, close: () => new Promise(r => server.close(r)) })));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = process.argv[2] || 'src', port = +(process.argv[3] || 8080);
  const { port: p } = await serve(root, port);
  console.log(`Serving ${root} at http://127.0.0.1:${p}/  (index.html = prototype, viewer.html, diorama.html)`);
}
