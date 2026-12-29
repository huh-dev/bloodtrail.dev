export type StepKind = 'page' | 'click' | 'rage' | 'error' | 'fill' | 'submit' | 'report';

/** One thing the visitor did, or that happened to them. `at` is the visitor's clock, in milliseconds. */
export interface Step { at: number; kind: StepKind; text: string }

/** A page or a sign of trouble, for the small timeline in the list of visits. */
export interface Mark { at: number; kind: StepKind }

/** What the list shows about a visit. */
export interface Visit {
  id: string;
  /** The label your app gave this visitor, or empty. It is sent by the browser, so it is not proof of who it was. */
  user: string;
  /** When the server got the first and the last batch. */
  first: number;
  last: number;
  browser: string;
  width: number;
  /** The first page. */
  entry: string;
  pages: number;
  clicks: number;
  rages: number;
  errors: number;
  /** The first error, as the browser words it. */
  error: string;
  /** What was clicked just before the first error, or empty. */
  after: string;
  /** The first thing the visitor kept clicking. */
  rage: string;
  reports: number;
  /** What the visitor last wrote about a problem. */
  report: string;
  /** The first and last step, on the visitor's clock. */
  from: number;
  to: number;
  marks: Mark[];
}

/** An rrweb event. */
export interface ReplayEvent { type: number; timestamp: number; data?: unknown }

/** Everything needed to play a visit. */
export interface Recording { visit: Visit; steps: Step[]; events: ReplayEvent[] }
