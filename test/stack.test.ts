import assert from 'node:assert/strict';
import { test } from 'node:test';
import { framesOf } from '../src/stack.ts';

test('a stack is read as Chrome, Firefox and Safari write it', () => {
  const at = (stack: string) => framesOf(stack).map(f => [f.name, f.file, f.line, f.column]);
  assert.deepEqual(at(['at showReceipt (https://a.test/x.js:18:24)', 'at async pay (https://a.test/x.js:1:2)', 'at https://a.test/app/(shop)/page.js:3:4', 'at new Cart (https://a.test/app/(shop)/page.js:5:6)', 'at Object.b [as c] (https://a.test/@vite/x.js:7:8)', 'at eval (eval at go (https://a.test/x.js:1:1), <anonymous>:4:17)'].join('\n')), [
    ['showReceipt', 'https://a.test/x.js', 18, 24], ['pay', 'https://a.test/x.js', 1, 2], ['', 'https://a.test/app/(shop)/page.js', 3, 4], ['Cart', 'https://a.test/app/(shop)/page.js', 5, 6], ['Object.b', 'https://a.test/@vite/x.js', 7, 8], ['eval', '<anonymous>', 4, 17]].map(f => f[0] === 'Cart' ? ['new Cart', ...f.slice(1)] : f));
  assert.deepEqual(at(['showReceipt@https://a.test/x.js:18:24', 'async*pay@https://a.test/@vite/x.js:1:2', 'go/<@https://a.test/x.js:3:4', '@https://a.test/x.js:5:6', 'https://a.test/@vite/x.js:7:8', 'global code@https://a.test/x.js:9:1'].join('\n')), [
    ['showReceipt', 'https://a.test/x.js', 18, 24], ['pay', 'https://a.test/@vite/x.js', 1, 2], ['go', 'https://a.test/x.js', 3, 4], ['', 'https://a.test/x.js', 5, 6], ['', 'https://a.test/@vite/x.js', 7, 8], ['global code', 'https://a.test/x.js', 9, 1]]);
  assert.deepEqual(framesOf('nothing to read\n\n@[native code]'), []);
});
