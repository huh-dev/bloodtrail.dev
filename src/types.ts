export type StepKind = 'page' | 'click' | 'rage' | 'error' | 'fill' | 'submit' | 'report' | 'request' | 'moment' | 'dead' | 'slow' | 'left' | 'console';

/**
 * One thing the visitor did, or that happened to them. A `moment` is one the app named itself, with `moment()`. Three say something about
 * a step before them with the same text, and none is a problem: a `dead` click is one the page did not change for, `slow` is a click that was
 * answered late or a page that was late to show, and `left` is the last field of a form that was filled in and never sent. `at` is the visitor's clock, in milliseconds. */
export interface Step {
  at: number;
  kind: StepKind;
  text: string;
  /** What a request was answered with. Under 400 it was only slow. 0 is no answer, and -1 is that the visitor was offline. */
  status?: number;
  /** How long it took, in milliseconds: a request, a slow page, or from the click or the last key on. `at` is the end of it. */
  took?: number;
  /** The calls that led to an error, or to one in the console, as the browser words them. Missing if the last error with this text had the same. Empty if there were too many to tell. */
  stack?: string;
  /** The same calls in your own code, worked out with `sourceMap` when the visit is read. */
  frames?: Frame[];
}

/** One call in a stack. */
export interface Frame {
  name: string;
  file: string;
  line: number;
  column: number;
  /** The line of code, and where in it the call is. Only with a source map. */
  code?: string;
  at?: number;
}

/** A page or a sign of trouble, for the small timeline in the list of visits. */
export interface Mark { at: number; kind: StepKind }

/** Something broke, the visitor kept clicking something in vain, or they wrote about a problem and nothing else shows it. */
export type Trouble = 'broke' | 'rage' | 'wrote';

/** Something that went wrong in a visit. */
export interface Wrong {
  kind: Trouble;
  /** The error, what was clicked, or what the visitor wrote. */
  text: string;
  /** What was clicked just before it broke, or empty. */
  after: string;
}

/** What `onProblem` is told. */
export interface Problem extends Wrong {
  /** The same for the same trouble in every visit and every browser. What a visitor wrote has an id of its own. */
  id: string;
}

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
  /** What else went wrong, after the first error and the first thing clicked in vain. Missing when that is nothing. */
  more?: Wrong[];
  /** The first and last step, on the visitor's clock. */
  from: number;
  to: number;
  marks: Mark[];
  /** How much of it can be played, when it was recorded with `record: 'moments'`. Missing when that is all of it. */
  replay?: 'moments' | 'none';
  /** When it was moved to the trash. Missing for a visit that is not there. */
  trashed?: number;
}

/**
 * What the recorder sent: rrweb's events for the pointer, the scrolling and what is typed, and events of its own
 * for the page and its changes (`wire.ts`). Where rrweb has the masked `text` of a field, `data.stars` says how
 * many stars it is. Older recordings are rrweb's events all through.
 */
export interface ReplayEvent { type: number; timestamp: number; data?: unknown }

/** Everything needed to play a visit. */
export interface Recording {
  visit: Visit;
  steps: Step[];
  events: ReplayEvent[];
  /** The address of your repo, for the button that opens an issue. Missing without the `repo` option. */
  repo?: string;
}
