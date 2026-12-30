import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { build } from 'esbuild';
import { fileSourceMaps, fileStorage } from '../src/server/index.ts';
import { framesOf } from '../src/stack.ts';
import type { Step } from '../src/types.ts';
import { app, batch, folder } from './helpers.ts';

test('a stack is read as Chrome, Firefox and Safari write it', () => {
  const at = (stack: string) => framesOf(stack).map(f => [f.name, f.file, f.line, f.column]);
  assert.deepEqual(at(['at showReceipt (https://a.test/x.js:18:24)', 'at async pay (https://a.test/x.js:1:2)', 'at https://a.test/app/(shop)/page.js:3:4', 'at new Cart (https://a.test/app/(shop)/page.js:5:6)', 'at Object.b [as c] (https://a.test/@vite/x.js:7:8)', 'at eval (eval at go (https://a.test/x.js:1:1), <anonymous>:4:17)'].join('\n')), [
    ['showReceipt', 'https://a.test/x.js', 18, 24], ['pay', 'https://a.test/x.js', 1, 2], ['', 'https://a.test/app/(shop)/page.js', 3, 4], ['Cart', 'https://a.test/app/(shop)/page.js', 5, 6], ['Object.b', 'https://a.test/@vite/x.js', 7, 8], ['eval', '<anonymous>', 4, 17]].map(f => f[0] === 'Cart' ? ['new Cart', ...f.slice(1)] : f));
  assert.deepEqual(at(['showReceipt@https://a.test/x.js:18:24', 'async*pay@https://a.test/@vite/x.js:1:2', 'go/<@https://a.test/x.js:3:4', '@https://a.test/x.js:5:6', 'https://a.test/@vite/x.js:7:8', 'global code@https://a.test/x.js:9:1'].join('\n')), [
    ['showReceipt', 'https://a.test/x.js', 18, 24], ['pay', 'https://a.test/@vite/x.js', 1, 2], ['go', 'https://a.test/x.js', 3, 4], ['', 'https://a.test/x.js', 5, 6], ['', 'https://a.test/@vite/x.js', 7, 8], ['global code', 'https://a.test/x.js', 9, 1]]);
  assert.deepEqual(framesOf('nothing to read\n\n@[native code]'), []);
});

/** A small app, built as one does, that breaks when it is run. */
async function broken() {
  const dir = await folder();
  await mkdir(join(dir, 'src')); await mkdir(join(dir, 'node_modules/tiny'), { recursive: true });
  await writeFile(join(dir, 'node_modules/tiny/index.js'), 'export function callAll(list) {\n  for (const one of list) one();\n}\n');
  await writeFile(join(dir, 'src/receipt.js'), '// A comment, so it is not the first line.\nexport function showReceipt(reply) {\n  const number = reply.order.id;\n  globalThis.shown = number;\n}\n');
  await writeFile(join(dir, 'src/pay.js'), "import { callAll } from 'tiny';\nimport { showReceipt } from './receipt.js';\nfunction payNow() {\n  showReceipt({});\n  globalThis.paid = true;\n}\ncallAll([payNow, () => showReceipt({ order: {} })]);\n");
  await build({ entryPoints: [join(dir, 'src/pay.js')], outfile: join(dir, 'dist/assets/pay.js'), bundle: true, minify: true, sourcemap: 'external', format: 'iife', logLevel: 'silent' });
  let stack = '';
  try { await import(join(dir, 'dist/assets/pay.js')); } catch (error) { stack = (error as Error).stack!; }
  // As the browser would have it, for where it is served.
  const built = stack.split('\n').filter(line => line.includes('pay.js')).map(line => line.trim().replace(/(file:\/\/)?\/[^ (]*\/dist\//, 'https://shop.test/')).join('\n');
  assert.match(built, /https:\/\/shop\.test\/assets\/pay\.js:1:\d+/);
  return { dir, built };
}
const visitWith = (stack: string) => batch('a1', { steps: [{ at: 1, kind: 'click', text: 'Pay' }, { at: 2, kind: 'error', text: 'x', stack }] });

test('a built file is read as the code it was made of', async () => {
  const { dir, built } = await broken();
  const { send, read } = app(fileStorage(await folder()), { sourceMap: fileSourceMaps(join(dir, 'dist')) });
  await send(visitWith(built));
  const { frames, stack } = (await read()).steps[1]!;
  assert.equal(stack, built);
// The package has its own word for what it was handed, and that is not what it is called.
  assert.deepEqual(frames!.slice(0, 2).map(f => [f.name, f.file.replace(/.*(?=src\/)/, ''), f.line]), [['showReceipt', 'src/receipt.js', 3], ['', 'src/pay.js', 4]]);
  assert.equal(frames![0]!.code, 'const number = reply.order.id;');
  assert.equal(frames![0]!.code!.slice(frames![0]!.at), 'id;');
  assert.ok(frames!.some(f => f.file.includes('node_modules/tiny/')));
  // The list has nothing of it.
  assert.equal(JSON.stringify(frames).includes('undefined'), false);
});

test('without a map, or with a broken one, the visit opens as it is', async t => {
  const log = t.mock.method(console, 'error', () => {});
  const stack = 'at a (https://shop.test/assets/pay.js:1:5)';
  for (const [sourceMap, told] of [[undefined, 0], [() => null, 0], [() => '{', 1], [() => { throw new Error('no'); }, 1], [() => '{"version":3,"sources":[],"mappings":""}', 0]] as const) {
    log.mock.resetCalls();
    const { send, read } = app(fileStorage(await folder()), { ...sourceMap && { sourceMap } });
    await send(visitWith(stack));
    const step = (await read()).steps[1] as Step;
    assert.deepEqual([step.stack, step.frames, log.mock.callCount()], [stack, undefined, told]);
  }
});

test('a visitor cannot make it read anything but maps in the folder', async () => {
  const dir = await folder();
  await mkdir(join(dir, 'out/js'), { recursive: true });
  await writeFile(join(dir, 'secret.map'), 'secret'); await writeFile(join(dir, 'out/js/a.js'), 'a()'); await writeFile(join(dir, 'out/js/a.js.map'), 'mine');
  // As Next.js does it, and a name that leads out of the folder.
  await writeFile(join(dir, 'out/js/c.js'), 'c()\n\n//# sourceMappingURL=d.js.map'); await writeFile(join(dir, 'out/js/d.js.map'), 'another name');
  await writeFile(join(dir, 'out/js/e.js'), 'e()\n//# sourceMappingURL=../../secret.map');
  const find = fileSourceMaps(join(dir, 'out'), '/_next/static/');
  assert.equal(await find('https://a.test/_next/static/js/a.js'), 'mine');
  assert.equal(await find('https://a.test/_next/static/js/c.js'), 'another name');
  for (const path of ['/js/a.js', '/_next/static/js/e.js', '/_next/static', '/_next/static/../../../secret', '/_next/static/..%2f..%2fsecret', '/_next/static/%2e%2e/secret', '/_next/static/js/..%5c..%5csecret', '/_next/static/js/b.js', '/_next/static/js/a.js/x', '/_next/static/%00', '/_next/static/%ff', '/_next/static/' + 'x'.repeat(5000)]) assert.equal(await find('https://a.test' + path), null, path);
  assert.equal(await find('not an address'), null);
  // However many scripts a visit names, only so many are looked for.
  let asked = 0;
  const { send, read } = app(fileStorage(await folder()), { sourceMap: () => { asked++; return null; } });
  await send(batch('a1', { steps: Array.from({ length: 90 }, (_, i) => ({ at: i, kind: 'error', text: 'x', stack: `at a (https://a.test/${i}.js:1:1)\nat b (file:///etc/passwd:1:1)` })) }));
  await read();
  assert.equal(asked, 20);
});
