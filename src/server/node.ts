import type { IncomingMessage, ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import type { ReadableStream as NodeStream } from 'node:stream/web';
import { createGzip } from 'node:zlib';

const takesGzip = (header: unknown) => /\bgzip\b(?!\s*;\s*q=0(\.0*)?\s*(,|$))/i.test(String(header ?? ''));

/** Turns the handler into one for Express, Connect or plain `node:http`. */
export function toNode(handler: (request: Request) => Promise<Response>) {
  return async (req: IncomingMessage & { originalUrl?: string }, res: ServerResponse): Promise<void> => {
    try {
      const headers = new Headers();
      for (const [name, value] of Object.entries(req.headers)) if (value !== undefined && !name.startsWith(':')) headers.set(name, Array.isArray(value) ? value.join(', ') : value);
      const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
      // The host only fills in the address. Express takes the mount path off `url`, so prefer the original.
      const request = new Request(new URL(req.originalUrl ?? req.url ?? '/', 'http://' + (req.headers.host ?? 'localhost')), {
        method: req.method, headers, ...hasBody ? { body: Readable.toWeb(req) as unknown as ReadableStream, duplex: 'half' } : {},
      } as RequestInit);
      const response = await handler(request);
      // Recordings are large and repetitive.
      const zip = response.body && response.headers.get('content-type') === 'application/json' && takesGzip(req.headers['accept-encoding']);
      res.writeHead(response.status, { ...Object.fromEntries(response.headers), ...zip ? { 'content-encoding': 'gzip', vary: 'Accept-Encoding' } : {} });
      if (!response.body) { res.end(); return; }
      const body = Readable.fromWeb(response.body as unknown as NodeStream);
      body.on('error', () => res.destroy());
      res.on('close', () => body.destroy());
      if (zip) body.pipe(createGzip()).pipe(res); else body.pipe(res);
    } catch (error) {
      console.error('bloodtrail:', error);
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  };
}
