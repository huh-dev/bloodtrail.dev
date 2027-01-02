// The test pages, the built scripts and the real handler, for the parts of the test. Keeps what the recorder sent, as text.
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { createBloodtrail, fileStorage } from '../../dist/server/index.js';

const here = path => fileURLToPath(new URL(path, import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png' };
/** The page, and another site for a frame the recorder cannot read. */
const PORT = Number(process.env.TEST_PORT ?? 4711), OTHER = PORT + 1;

export async function serve() {
  const data = await mkdtemp(join(tmpdir(), 'bloodtrail-test-'));
  const trail = createBloodtrail({ storage: fileStorage(data), authorize: () => true });
  const sent = { bodies: [], bytes: 0 };

  const main = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost:' + PORT);
    try {
      if (url.pathname.startsWith('/api/bloodtrail/')) {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        const body = Buffer.concat(chunks);
        if (req.method === 'POST') {
          sent.bytes += body.length;
          sent.bodies.push((body[0] === 0x1f && body[1] === 0x8b ? gunzipSync(body) : body).toString());
        }
        const headers = new Headers();
        for (const [name, value] of Object.entries(req.headers)) if (typeof value === 'string') headers.set(name, value);
        const answer = await trail.handler(new Request(url, { method: req.method, headers, body: body.length ? body : undefined }));
        res.writeHead(answer.status, Object.fromEntries(answer.headers)).end(Buffer.from(await answer.arrayBuffer()));
        return;
      }
      // Chrome asks for it by itself, and a 404 would be in the console.
      if (url.pathname === '/favicon.ico') { res.writeHead(204).end(); return; }
      // For the requests that go wrong. `slow` never answers.
      if (url.pathname.startsWith('/api/answers/')) {
        const how = url.pathname.split('/')[3];
        if (how === 'dies') res.destroy();
        else if (how === 'late') setTimeout(() => res.writeHead(200).end('{}'), +url.pathname.split('/')[4]);
        else if (how !== 'slow') res.writeHead(+how, { 'Content-Type': 'application/json' }).end('{"secret":"CANARYANSWER"}');
        return;
      }
      // The scripts as an app without a bundler gets them, and the player's parts by themselves.
      const built = url.pathname.match(/^\/(bloodtrail|dist)\/([\w/.-]+\.js)$/);
      // A page that takes its time.
      if (url.searchParams.has('wait')) await new Promise(done => setTimeout(done, +url.searchParams.get('wait')));
      const file = built ? here('../../dist/' + (built[1] === 'dist' ? '' : 'browser/') + normalize(built[2])) : join(here('www'), normalize(url.pathname));
      let body = await readFile(file);
      // The test page names the other site.
      if (extname(file) === '.html') body = body.toString().replaceAll('localhost:4712', 'localhost:' + OTHER);
      // A stylesheet that is not there yet when the page is read.
      if (url.pathname.endsWith('late.css')) await new Promise(done => setTimeout(done, 150));
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' }).end(body);
    } catch { res.writeHead(404).end('Not found'); }
  });
  const other = createServer(async (_, res) => res.writeHead(200, { 'Content-Type': TYPES['.html'] }).end(await readFile(here('www/other.html'))));

  const listen = (server, port) => new Promise((done, failed) => server.once('error', failed).listen(port, '127.0.0.1', done));
  await listen(main, PORT);
  await listen(other, OTHER);
  return {
    sent,
    origin: 'http://localhost:' + PORT,
    other: 'http://localhost:' + OTHER,
    async close() {
      for (const server of [main, other]) { server.close(); server.closeAllConnections(); }
      await rm(data, { recursive: true, force: true });
    },
  };
}
