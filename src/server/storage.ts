import type { Visit } from '../types.ts';
import type { StoredBatch, StoredVisit } from './visits.ts';

/** What `Storage.update` should save, or null to save nothing. */
export type Change = (found: StoredVisit | null) => { visit: StoredVisit; batch: StoredBatch | null } | null;

/** What is picked in the dashboard, for everyone. */
export interface Settings {
  /** Whether visits with only steps are saved. */
  keepSteps?: boolean;
  /** Visits are deleted after this many days. */
  keepDays?: number;
}

/**
 * Where recordings are kept. bloodtrail comes with `fileStorage` and `postgresStorage`; write your own
 * for anything else. Everything in it is plain JSON, and ids are always 32 hex digits.
 */
export interface Storage {
  /**
   * Finds a visit, hands it to `change`, and saves the visit that comes back, and the batch if there is one.
   * Null saves nothing. Two updates of
   * the same visit must not overwrite each other: use a lock or a transaction, or call `change` again
   * with the newer visit.
   */
  update(id: string, change: Change): Promise<void>;
  /** Every visit, latest first. */
  list(): Promise<Visit[]>;
  /** A visit and its batches, in any order. */
  read(id: string): Promise<{ visit: Visit; batches: StoredBatch[] } | null>;
  /** Deletes a visit and its batches. False if there was none. */
  remove(id: string): Promise<boolean>;
  /** Deletes visits last heard from before `before`. */
  expire(before: number): Promise<void>;
  /**
   * The settings, after saving the ones it is given. `{}` when none were ever saved, and null when there is nowhere to
   * keep them. Can be left out: then they are only set in code.
   */
  settings?(change?: Settings): Promise<Settings | null>;
}
