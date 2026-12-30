// What counts as something that broke. Shared by the recorder, the server and the player, so they never disagree.
import type { Step } from './types.ts';

type What = Pick<Step, 'kind' | 'text' | 'status'>;

/**
 * An error, a server that failed, or no answer from the app's own server. An answer like 401 or 404 is often meant,
 * and another site that does not answer is mostly a blocked tracker. The app's own addresses are sent as a path.
 */
export const isBreak = ({ kind, text, status = 1 }: What) => kind === 'error' || (kind === 'request' && (status >= 500 || (status === 0 && / \//.test(text))));

/** A request that failed, in words. */
export const requestWords = ({ text, status = 0 }: What) => text + (status > 0 ? ' answered ' + status : status ? ' failed, they were offline' : ' got no answer');
