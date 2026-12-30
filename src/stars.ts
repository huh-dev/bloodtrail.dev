// Typed text is recorded as stars. Sending them all for every key would make a long message enormous, so the
// recorder sends how many there are (`watch.ts`), and the player makes them again.
import type { ReplayEvent } from './types.ts';

/** More than anyone types, and few enough to draw. */
const MOST = 1e5;
interface Typed { text?: string; stars?: number }

/** The event as rrweb knows it. The stars are only made when they are read, since every key has its own. */
export function withStars(event: ReplayEvent): ReplayEvent {
  const data = event.data as Typed | undefined;
  if (typeof data?.stars !== 'number') return event;
  const many = Math.min(MOST, Math.max(0, Math.floor(data.stars) || 0));
  return { ...event, data: { ...data, get text() { return '*'.repeat(many); } } };
}
