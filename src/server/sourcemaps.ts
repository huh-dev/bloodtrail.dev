// Turns the calls in a built file into those in your own code. Done when a visit is opened, never while recording.
import { readFile } from 'node:fs/promises';
import nodeModule from 'node:module';
import { dirname, join } from 'node:path';
import { framesOf } from '../stack.ts';
import type { Frame, Step } from '../types.ts';

/**
 * Gets the address of a script, such as `https://example.com/assets/pay-9f1c.js`, without its query, and gives back
 * the text of its source map, or null. The address comes from a visitor's browser, so do not trust it.
 */
export type FindMap = (script: string) => string | null | undefined | Promise<string | null | undefined>;

/** A visit can name any number of scripts, and each is a file to find and read. */
const MAX_SCRIPTS = 20, MAX_CODE = 200;

/** A file, or null when there is none. */
const textOf = (file: string) => readFile(file, 'utf8').catch((e: NodeJS.ErrnoException) => { if (['ENOENT', 'ENOTDIR', 'EISDIR', 'ENAMETOOLONG'].includes(e.code ?? '')) return null; throw e; });

/**
 * Finds source maps in the folder your scripts are in, next to each script: the one it names itself, or `pay.js.map`
 * for `pay.js`. `servedAt` is the address the folder has in the browser: `fileSourceMaps('.next/static', '/_next/static')`.
 */
export function fileSourceMaps(dir: string, servedAt = '/'): FindMap {
  const base = '/' + servedAt.replace(/^\/+|\/+$/g, '');
  return async script => {
    let path: string;
    try { path = decodeURIComponent(new URL(script).pathname); } catch { return null; }
    const parts = path.split('/').filter(Boolean), from = base.split('/').filter(Boolean);
    // Nothing but plain names below the folder.
    if (from.some((part, i) => parts[i] !== part) || parts.length === from.length || parts.some(part => part === '..' || /[\\\0:]/.test(part))) return null;
    const file = join(dir, ...parts.slice(from.length)), code = await textOf(file);
    if (code === null) return null;
    // The last line of a script says what its map is called: Next.js gives the two different names. Some builds leave it out.
    const name = /\/\/[#@] sourceMappingURL=(?:[^\s?#]*\/)?([^\s/\\?#]+\.map)\s*$/.exec(code.slice(-1000))?.[1];
    return textOf(name ? join(dirname(file), name) : file + '.map');
  };
}

interface Sources { sources?: (string | null)[]; sourcesContent?: (string | null)[]; sections?: { map: Sources }[] }
interface Origin { generatedLine?: number; name?: string; originalSource?: string; originalLine?: number; originalColumn?: number }
type Look = (line: number, column: number) => (Frame & { called: string; has(name: string): boolean }) | null;

function open(text: string): Look | null {
  // Not every runtime that runs the handler has it.
  if (typeof nodeModule.SourceMap !== 'function') return null;
  // Some servers put this first, so that no page can read it as a script.
  const map = JSON.parse(text.replace(/^\)\]\}'[^\n]*\n/, '')) as Sources, found = new nodeModule.SourceMap(map as ConstructorParameters<typeof nodeModule.SourceMap>[0]);
  const code = new Map<string, string[]>();
  for (const part of map.sections?.map(s => s.map) ?? [map]) part.sources?.forEach((name, i) => { const text = part.sourcesContent?.[i]; if (name && text && !code.has(name)) code.set(name, text.split('\n')); });
  return (line, column) => {
    // Browsers count from 1, and maps from 0.
    const { generatedLine, originalSource: file, originalLine, originalColumn, name = '' } = found.findEntry(line - 1, column - 1) as Origin;
    // The nearest one can be on a line before, and that is other code.
    if (generatedLine !== line - 1 || !file || originalLine === undefined || originalColumn === undefined) return null;
    const lines = code.get(file) ?? [], text = lines[originalLine] ?? '', from = Math.max(text.length - text.trimStart().length, originalColumn - MAX_CODE / 2);
    const plain = file.replace(/^[\w-]+:\/\/[^/]*\//, '').replace(/^(?:\.{1,2}\/|\[project\]\/)+/, '').replace(/\?.*$/, '');
    return { name: '', file: plain, line: originalLine + 1, column: originalColumn + 1, called: name, has: name => lines.some(line => line.split(/[^\w$]+/).includes(name)), ...text.trim() && { code: text.slice(from, from + MAX_CODE).trimEnd(), at: Math.max(0, originalColumn - from) } };
  };
}

/** The steps, with the calls of every error in your own code as far as there are maps for it. */
export async function withSource(steps: Step[], find: FindMap): Promise<Step[]> {
  const maps = new Map<string, Promise<Look | null>>();
  const mapOf = (script: string) => {
    if (!/^https?:/.test(script)) return null;
    if (!maps.has(script)) {
      if (maps.size >= MAX_SCRIPTS) return null;
      maps.set(script, (async () => {
        // A map that is missing or broken must not keep anyone from the replay.
        try { const text = await find(script); return text ? open(text) : null; } catch (error) { console.error('bloodtrail: the source map of ' + script + ' could not be read.', error); return null; }
      })());
    }
    return maps.get(script)!;
  };
  return Promise.all(steps.map(async step => {
    if (!step.stack) return step;
    const built = framesOf(step.stack), found = await Promise.all(built.map(async f => (await mapOf(f.file))?.(f.line, f.column) ?? null));
    if (!found.some(Boolean)) return step;
    return { ...step, frames: built.map((f, i): Frame => {
      if (!found[i]) return f;
      const { called: _, has, ...own } = found[i], called = found[i + 1]?.called;
      // A map has no names for functions, but where one was called stands what it is called. A package that is
      // handed a function has its own word for it, such as `callback`, which is not in the file the function is in.
      return { ...own, name: f.name.length > 2 ? f.name : called && has(called) ? called : '' };
    }) };
  }));
}
