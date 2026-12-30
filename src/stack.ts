// Reads the stack of an error, which every browser writes in its own way. Shared by the server and the player.
import type { Frame } from './types.ts';

/** The calls that led to an error, the last one first. */
export function framesOf(stack: string): Frame[] {
  return stack.split('\n').flatMap(line => {
    // Chrome: `at name (file:1:2)` or `at file:1:2`. Firefox and Safari: `name@file:1:2` or `file:1:2`.
    const [, name = '', file = '', row, column] = /^at (?:(.*?) \()?(.*?):(\d+):(\d+)\)?$/.exec(line) ?? /^(?:((?:(?!:\/\/)[^@])*)@)?(.*):(\d+):(\d+)$/.exec(line) ?? [];
    // In code made by `eval` the file is where that was called, and then what it was.
    return row ? [{ name: name.replace(/^async[ *]| \[as .*|[/<]+$/g, ''), file: file.replace(/^eval at .*, /, ''), line: Number(row), column: Number(column) }] : [];
  });
}
