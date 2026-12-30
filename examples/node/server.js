// The demo shop without a framework or a bundler. Run `npm run demo` in the main folder.
// In your own app the import is 'bloodtrail/server'.
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createBloodtrail, fileStorage, toNode } from '../../dist/server/index.js';
import { fill } from './sample.js';

const here = path => fileURLToPath(new URL(path, import.meta.url));
const PORT = Number(process.env.PORT ?? 3000);

const storage = fileStorage(process.env.DATA ?? here('data'));
// Only for the demo: made-up visits, so there is something to watch.
const added = await fill(storage);
if (added) console.log(`added ${added} made-up visits`);

const trail = createBloodtrail({
  storage,
  // A demo that only this machine can reach. In your app, check that the user is an admin.
  authorize: () => true,
});
const replay = toNode(trail.handler);

const PAGES = { '/': 'shop.html', '/checkout': 'checkout.html', '/admin': 'admin.html', '/demo.css': 'demo.css' };
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript' };

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  // Broken on purpose, so there is something to find in the dashboard.
  if (pathname === '/api/pay') { res.writeHead(500, { 'Content-Type': 'application/json' }).end('{"error":"the bank did not answer"}'); return; }
  if (pathname.startsWith('/api/bloodtrail/')) return replay(req, res);
  const script = pathname.match(/^\/bloodtrail\/([\w-]+\.js)$/)?.[1];
  const file = script ? here('../../dist/browser/' + script) : PAGES[pathname] && here('public/' + PAGES[pathname]);
  try {
    if (!file) throw new Error('no such page');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)], 'Cache-Control': 'no-cache' }).end(body);
  } catch { res.writeHead(404).end('Not found'); }
}).listen(PORT, '127.0.0.1', () => console.log(`the shop        http://localhost:${PORT}\nthe dashboard   http://localhost:${PORT}/admin`));
