// How the recorder writes down a page and what changes in it. Everything else it sends, the pointer, the scrolling
// and what is typed, is in rrweb's own form, which the player reads as it is. Shared with the player.

/** The kinds of events that are ours. rrweb's own are 0 to 6. */
export const PICTURE = 10, CHANGE = 11;
/** Nothing is recorded from here to the next picture, because only moments of the visit are. It has no data. */
export const REST = 12;

/** Attributes as rrweb's player takes them: `_cssText` is the text of a stylesheet, `rr_width` and `rr_height` the size of what was left out. */
export type Attrs = Record<string, string>;
/** An element: its name, its attributes or 0, then what is in it. */
export type Plain = [tag: string, attrs: Attrs | 0, ...kids: Sent[]];
/** An element with more to it: a tree of its own, a page of its own, or drawn as SVG without being in one here. */
export interface Extra { el: Plain; shadow?: Sent[]; frame?: Doc; svg?: 1 }
/**
 * A node. Text is a string. Nodes are sent without ids: they are numbered in the order they are written,
 * an element before its own tree, that before what is in it, and its frame last.
 */
export type Sent = string | Plain | Extra;
/** A document: its doctype or 0, and where its addresses start from when that is not the page's. */
export interface Doc { doc: [name: string, publicId: string, systemId: string] | 0; quirks?: 1; base?: string; kids: Sent[] }

/** A stylesheet made in script, rule by rule. */
export type Sheet = [sheet: number, rules: string[]];
/** The made stylesheets a document uses, or the tree of the element `-in`. */
export type Adopt = [where: number, sheets: number[]];
/** A rule put in at a place, or taken out when there is no text. No place: the text is the whole sheet. Of an element, or of the made sheet `-of`. */
export type Rule = [of: number, at: number | number[] | null, text?: string];
/** Something new: in `parent`, or in the tree of the element `-parent`, before `before` or last when that is 0. `frame` is the document it is in, when not the page. */
export type Add = [parent: number, before: number, node: Sent | Doc, frame?: number];

interface Sheets { sheets?: Sheet[]; adopt?: Adopt[] }
/** The whole page, numbered from 1, and how far it was scrolled. */
export interface Picture extends Sheets { page: Doc; x: number; y: number }
export interface Change extends Sheets {
  /** The number of the first new node. */
  at?: number;
  /** Where addresses start from, when that has changed. */
  base?: string;
  /** What was taken out of each parent: `[parent, node, node]`. */
  removes?: number[][];
  adds?: Add[];
  /** Null takes the attribute away. */
  attrs?: [id: number, name: string, value: string | null][];
  texts?: [id: number, text: string][];
  rules?: Rule[];
}
