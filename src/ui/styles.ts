// The look of the player and the dashboard, the same as the site's. They live in a shadow root, so none of this
// reaches the app around them. Set `--bloodtrail-font` and `--bloodtrail-accent` from outside.

export const BASE = `:host { display: flex; flex-direction: column; box-sizing: border-box; flex: 1 1 auto; height: 100%; min-height: var(--least, 480px); container-type: inline-size; overflow: clip; text-align: start; letter-spacing: normal; text-transform: none; font: 400 15px/1.6 var(--text); font-variant-ligatures: none; font-variant-numeric: tabular-nums; -webkit-font-smoothing: antialiased;
  color-scheme: dark; color: var(--ink); background: var(--ground);
  --text: var(--bloodtrail-font, "Bloodtrail Text", ui-monospace, Menlo, Consolas, monospace);
  --head: var(--bloodtrail-font, "Bloodtrail Head", "Bloodtrail Text", ui-monospace, Menlo, Consolas, monospace);
  --ground: #0a0a0a; --box: #131211; --lift: #1d1b1a; --line-lit: #505050; --bar: #2b2927; --dot: #777;
  --red: var(--bloodtrail-accent, #dc1f3a); --red-text: #f4475f; --stamp: #e8324c; --tan: #d9c594; --tan-text: #d9c594; --ash: #8c8c8c; --on: #0a0a0a;
  --ink: #fff; --ink-1: #e6e6e6; --ink-2: #a2a2a2; --ink-3: #8c8c8c;
  --ease: cubic-bezier(.16, 1, .3, 1); }
:host([hidden]) { display: none; }
:host([data-theme=light]) { color-scheme: light;
  --ground: #fff; --box: #f6f4f1; --lift: #ece8e3; --line-lit: #a39d96; --bar: #e0dbd4; --dot: #8b857e;
  --red-text: #b3122a; --tan: #d6b765; --tan-text: #745a12; --ash: #a39d96;
  --ink: #141211; --ink-1: #2a2725; --ink-2: #5f5a55; --ink-3: #6b6660; }
* { box-sizing: border-box; }
[hidden] { display: none !important; }
.app { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; }
.defs { position: absolute; width: 0; height: 0; }
h2, h3, p, ul, ol { margin: 0; padding: 0; font: inherit; list-style: none; }
button, input { margin: 0; font: inherit; color: inherit; letter-spacing: inherit; }
input { caret-color: var(--red); }
code { padding: 1px .5ch; border-radius: 2px; background: var(--lift); font: inherit; color: var(--ink); }
::selection { background: var(--red); color: #fff; }
:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
/* Clicked, and not reached with the keyboard: see \`quiet\` in \`keys.ts\`. */
[data-clicked]:focus-visible { outline: none; }
* { scrollbar-color: var(--line-lit) transparent; scrollbar-width: thin; }

.ic { flex: none; width: 24px; height: 24px; fill: currentColor; overflow: visible; }
.soft { color: var(--ink-2); }
.bad { color: var(--red-text); }
.warn { color: var(--tan-text); }
.cut { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* Black capitals on ink. Red is something that broke, tan is someone who clicked in vain, grey is good to know. */
.stamp { position: relative; display: inline-block; padding: 0 calc(.5ch - .04em) 0 .5ch; color: var(--on); font-weight: 700; line-height: 1.35; letter-spacing: .04em; text-transform: uppercase; white-space: nowrap; isolation: isolate; }
.stamp::before { content: ""; position: absolute; z-index: -1; inset: 0; border-radius: 2px; background: var(--stamp); filter: url(#ink); }
.stamp.rage::before { background: var(--tan); filter: url(#ink-2); }
.stamp.wrote::before { background: var(--ash); filter: url(#ink-2); }
.link { padding: 6px 0; border: 0; background: none; color: var(--red-text); text-align: left; cursor: pointer; transition: color .15s; }
.link:hover { color: var(--ink); }
.btn { display: inline-flex; flex: none; border-radius: var(--round, 0); align-items: center; justify-content: center; gap: 9px; min-height: 38px; padding: 4px 14px; border: 0; background: var(--lift); cursor: pointer; white-space: nowrap; transition: background .15s, color .15s, transform .12s var(--ease); }
.btn:hover { background: color-mix(in srgb, var(--lift), var(--ink) 12%); }
.btn:active { transform: translateY(1px); }
.btn.quiet { background: none; color: var(--ink-2); }
.btn.quiet:hover { color: var(--ink); }
.btn.icon { width: 38px; padding: 0; }
.btn.sure, .btn.sure:hover { padding: 4px 12px; background: var(--stamp); color: var(--on); }
@container (max-width: 760px) { .btn { min-height: 44px; } .btn.icon { min-width: 44px; } }
@media (prefers-reduced-motion: reduce) { .btn { transition-property: background-color, color; } .btn:active { transform: none; } }`;

export const PLAYER = `.app { padding: var(--inset, 16px); }
.btn.round { width: 44px; min-height: 44px; margin-left: -12px; padding: 0; background: none; color: var(--red); }
.btn.round:hover { color: var(--ink); }
.btn.round .ic { width: 32px; height: 32px; }
.stage { position: relative; flex: 1; min-height: 200px; }
.stage .hint { position: absolute; max-width: 60ch; padding: 14px; color: var(--ink-2); text-wrap: pretty; }
.stage .hint:empty { display: none; }
.wait { width: 100%; height: 100%; border-radius: var(--round, 0); background: var(--lift); animation: wait 1.2s ease-in-out infinite alternate; }
@keyframes wait { to { opacity: .4; } }
/* The frame fills its room whatever window was recorded, and the page lies in the middle of it. */
.frame { position: absolute; inset: 0; display: flex; flex-direction: column; overflow: hidden; border-radius: var(--round, 0); background: var(--box); }
.paper { position: relative; flex: none; margin: auto; overflow: hidden; }
.address { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 16px; height: 36px; padding: 0 14px; white-space: nowrap; }
.address span { overflow: hidden; text-overflow: ellipsis; }
.address span + span { flex-shrink: 1000; color: var(--ink-2); }
.screen { transform-origin: 0 0; }
.screen iframe { display: block; border: 0; background: #fff; }
.replayer-wrapper { position: relative; }
.replayer-mouse { display: none; }
/* Drawn over the page and not scaled with it, so the pointer is as easy to see in a small player. */
.over { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
.over > * { position: absolute; top: 0; left: 0; }
.pointer { width: 26px; height: 26px; margin: -1px 0 0 -2px; fill: var(--red); stroke: #fff; stroke-width: 1.5; }
.ripple, .finger { width: 40px; height: 40px; margin: -20px 0 0 -20px; border: 3px solid var(--red); border-radius: 50%; transform-origin: 50% 50%; }
.finger { background: color-mix(in srgb, var(--red), transparent 65%); }
.field { outline: 2px solid var(--red); outline-offset: 2px; }
.field > * { position: absolute; top: 0; left: 0; }
#caret { width: 2px; background: var(--red); }
#caret.blink { animation: caret 1s step-end infinite; }
@keyframes caret { 50% { opacity: 0; } }
#typing { padding: 1px .8ch; background: var(--ground); white-space: nowrap; }
/* Over the last page that was seen, which is not what was there. */
.unseen { position: absolute; inset: 0; display: grid; place-items: center; background: var(--box); color: var(--ink-2); }
.broke { position: absolute; right: 14px; bottom: 14px; }
.hit { position: absolute; inset: 0; border: 4px solid var(--stamp); opacity: 0; pointer-events: none; }
.broke:not([hidden]) + .hit { animation: hit 1.1s ease-out; }
@keyframes hit { from { opacity: 1; } }
.skipped { position: absolute; bottom: 14px; left: 14px; padding: 1px .8ch; background: var(--ground); white-space: nowrap; pointer-events: none; }
.skipped:empty { opacity: 0; }

/* As high for every visit, so nothing moves on the way from one to the next. */
.deck { position: relative; flex: none; padding-top: 12px; }
.blank { visibility: hidden; }
.said { flex: 1; min-width: 0; margin: 0 8px; overflow: hidden; color: var(--ink-2); text-overflow: ellipsis; white-space: nowrap; }
.full { position: absolute; z-index: 5; bottom: calc(100% + 8px); left: 0; display: grid; gap: 6px; width: max-content; max-width: min(60ch, 100%); max-height: 260px; padding: 12px 14px; overflow: hidden; border-radius: var(--round, 0); background: var(--ground); color: var(--ink); box-shadow: 0 6px 24px rgb(0 0 0 / .35); line-height: 1.45; overflow-wrap: anywhere; pointer-events: none; }
.full small { color: var(--ink-2); font-size: inherit; }
/* Why it broke. As high as the replay above it leaves room for, so it never covers the controls. */
.card { position: absolute; z-index: 6; bottom: calc(100% + 8px); left: 0; width: min(500px, 100%); max-height: min(400px, var(--high, 400px)); padding: 8px 16px 14px; overflow: auto; overscroll-behavior: contain; border-radius: var(--round, 0); background: var(--ground); color: var(--ink); box-shadow: 0 6px 24px rgb(0 0 0 / .45); line-height: 1.5; animation: up .18s var(--ease); }
.card.right { left: auto; right: 0; }
.card:focus { outline: none; }
@keyframes up { from { opacity: 0; transform: translateY(8px); } }
@keyframes fade { from { opacity: 0; } }
.card .top { display: flex; align-items: center; gap: 6px; margin-right: -10px; }
.card .top h3 { flex: 1; min-width: 0; color: var(--ink-2); }
.why { display: grid; gap: 10px; }
.why p { overflow-wrap: anywhere; }
.why .req { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 1.2ch; }
.why .link { justify-self: start; }
.calls { display: grid; gap: 1px; }
.calls li { display: grid; grid-template-columns: minmax(0, 15ch) minmax(0, 1fr); gap: 0 2ch; color: var(--ink-2); overflow-wrap: anywhere; }
.calls .top-one { color: var(--ink); }
.calls .theirs { color: var(--ink-3); }
.calls .src { grid-column: 1 / -1; margin: 4px 0 6px; padding: 5px 10px; border-radius: 4px; white-space: pre-wrap; }
/* Stays at the foot of the card, however long the stack is. */
.foot { position: sticky; bottom: -14px; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 2ch; margin: 6px -16px -14px; padding: 8px 16px 14px; background: var(--ground); }
.foot button.btn { min-width: 29ch; background: var(--ink); color: var(--ground); font-weight: 700; }
.foot a.btn { color: var(--ink); text-decoration: none; }
.foot button.btn:hover { background: color-mix(in srgb, var(--ink), var(--ground) 14%); }
.foot p, .foot textarea { width: 100%; }
.foot textarea { margin-top: 6px; padding: 8px 10px; border: 1px solid var(--line-lit); border-radius: 4px; background: var(--box); color: var(--ink); font: inherit; resize: none; }
.src mark { background: none; color: var(--red-text); text-decoration: underline wavy 1px; text-underline-offset: 4px; }
.controls { display: flex; align-items: center; gap: 6px; }
/* The row below shows it. This is read out. */
.now { position: absolute; clip-path: inset(50%); }
.clock { margin: 0 8px; color: var(--ink-2); white-space: nowrap; }
#speed { min-width: 50px; }
/* What the dashboard adds. */
.tool { display: flex; gap: 6px; }

.trail { position: relative; margin-top: 8px; }
.trail::before, .trail::after { content: ""; position: absolute; z-index: 4; top: 0; bottom: 0; width: 56px; opacity: 0; pointer-events: none; transition: opacity .2s; }
.trail::before { left: 0; background: linear-gradient(90deg, var(--ground), transparent); }
.trail::after { right: 0; background: linear-gradient(-90deg, var(--ground), transparent); }
.more-before::before, .more-after::after { opacity: 1; }
/* For the keyboard and screen readers. The knob shows where it is. */
#seek { position: absolute; top: 18px; left: 0; width: 100%; height: 40px; opacity: 0; pointer-events: none; }
#seek:focus-visible ~ .stops .knob { outline: 2px solid var(--ink); outline-offset: 5px; }
.stops { overflow: auto hidden; overscroll-behavior-x: contain; scrollbar-width: none; cursor: grab; user-select: none; -webkit-user-select: none; }
.stops::-webkit-scrollbar { display: none; }
.sliding, .sliding * { cursor: grabbing !important; }
.film { position: relative; min-width: 100%; min-height: calc(5.8em + 74px); }
.film ol { display: flex; }
.film li { position: relative; flex: none; }
.line { position: absolute; top: 37px; left: 18px; right: 0; height: 2px; background: var(--line-lit); }
.line.red { background: var(--red); transform: scaleX(0); transform-origin: 0 0; }
.rail { position: absolute; z-index: 2; top: 18px; left: 0; right: 0; height: 40px; cursor: pointer; touch-action: pan-y; }
.knob { position: absolute; z-index: 3; top: 30px; left: -8px; width: 16px; height: 16px; border-radius: 50%; background: var(--ink); box-shadow: 0 0 0 4px var(--ground); pointer-events: none; }
.knob::before { content: ""; position: absolute; inset: 0; border-radius: 50%; background: inherit; transition: transform .15s var(--ease); }
.rail:hover + .knob::before, .held .knob::before { transform: scale(1.3); }
.stop { position: relative; display: flex; flex-direction: column; width: 100%; height: 100%; padding: 62px 14px 4px 9px; border: 0; background: none; color: var(--ink-2); text-align: left; line-height: 1.45; cursor: inherit; transition: color .15s; }
.stop:focus-visible { outline-offset: -2px; }
.stop > * { position: absolute; }
.stop time, .lull { top: 0; color: var(--ink-3); transition: color .15s; }
.lull { position: absolute; transform: translateX(-50%); white-space: nowrap; }
.bead { top: 24px; left: 4px; display: grid; place-items: center; width: 28px; height: 28px; background: var(--ground); }
.bead .ic { color: var(--dot); transition: color .2s; }
.tick { top: 32px; width: 4px; height: 12px; margin-left: -2px; background: var(--dot); opacity: .45; transition: opacity .15s; }
.tick.broke { background: var(--stamp); }
.tick.rage { background: var(--tan); }
.tick.past { opacity: 1; }
/* Not wider than what shows of it on a phone. */
.stop .text { position: static; display: grid; max-width: max(163px, 100cqi - 150px); justify-items: start; gap: 2px; height: calc(5.8em + 8px); align-content: start; overflow: hidden; }
.words, .stop small { display: -webkit-box; max-width: 100%; overflow: hidden; overflow-wrap: anywhere; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.stop small { color: var(--ink-2); font-size: inherit; word-break: break-all; -webkit-line-clamp: 1; }
.stop.has { cursor: pointer; }
.stop.has small { text-decoration: underline; text-decoration-color: var(--line-lit); text-underline-offset: 3px; }
.stop.has:hover small { text-decoration-color: currentColor; }
.stop:hover, .stop.on, .stop.on time { color: var(--ink); }
.stop.missed .bead .ic { opacity: .45; }
.stop.past .ic { color: var(--red); }
.stop.past.raged .ic { color: var(--tan); }

@container (max-width: 760px) {
  .controls { flex-wrap: wrap; }
  #show { order: 1; }
  /* No room for it. The step says it too. */
  .said { visibility: hidden; }
  .calls li { grid-template-columns: minmax(0, 1fr); margin-bottom: 4px; }
  .why .link, .foot .link { min-height: 44px; }
  .foot .btn { width: 100%; }
}
/* Movement goes. Colour changes stay. */
@media (prefers-reduced-motion: reduce) {
  .wait { animation: none; }
  .card { animation: fade .15s; }
  #caret.blink { animation: none; }
  .knob::before { transition: none; }
}`;

/** The grounds of the dashboard, also for the pictures of it in the settings. */
const DARK = '--ground: #0a0a0a; --sheet: #181615; --box: #1d1b1a; --lift: #262321; --bar: #322f2c; --hair: #2b2826;';
const LIGHT = '--ground: #f3f0ec; --sheet: #fff; --box: #f6f4f1; --lift: #ece8e3; --bar: #e0dbd4; --hair: #e4dfd8;';

export const DASHBOARD = `/* The rail is on the ground. The panel and the page are two sheets that lie on it, and the player takes over their colours. */
:host { ${DARK} --round: 8px; }
:host([data-theme=light]) { ${LIGHT} }
.panel, .main { --ground: var(--sheet); margin: 8px 8px 8px 0; border-radius: 12px; background: var(--ground); overflow: hidden; }
.view > * { --ground: inherit; --box: inherit; --lift: inherit; --bar: inherit; }
.app { flex-direction: row; }
/* The tooth of the paper, as on the site. */
.app::after { content: ""; position: absolute; z-index: 20; inset: 0; opacity: .05; pointer-events: none; background: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='2' seed='11' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(%23g)'/></svg>"); }
.main { flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; }
.main > section { flex: 1; min-height: 0; overflow: auto; }
.main > section:focus { outline: none; }
.cap { font: 500 19px/1.3 var(--head); letter-spacing: .04em; text-transform: uppercase; text-wrap: balance; }
.down { flex: none; padding: 10px 28px; background: var(--box); }
.down .stamp { margin-right: 1ch; }
.sk { background: var(--lift); animation: wait 1.2s ease-in-out infinite alternate; }
@keyframes wait { to { opacity: .4; } }
@keyframes appear { from { opacity: 0; } }

/* The rail of pages. */
.side { flex: none; width: 92px; display: flex; flex-direction: column; padding: 0 8px; }
/* Out of the dashboard, to the app around it. */
.leave { gap: 5px; margin-top: 13px; padding: 4px 0; font: 500 14px/1.3 var(--head); text-decoration: none; }
.leave:hover { background: none; }
.leave:focus-visible { outline-offset: -2px; }
.leave b { font-weight: inherit; }
.leave .ic { width: 17px; height: 17px; transition: transform .25s var(--ease); }
.leave:hover .ic { transform: translateX(-3px); }
.leave:not([hidden]) + .logo { margin-top: 13px; }
.logo { display: flex; justify-content: center; height: 38px; margin: 22px 0 18px; fill: var(--red); filter: url(#plate); }
.logo .mark { width: 26px; height: 38px; }
.logo .word { display: none; }
.nav { position: relative; flex: 1; display: flex; flex-direction: column; gap: 4px; }
.nav button { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; height: 64px; padding: 0; border: 0; border-radius: var(--round); background: none; color: var(--ink-2); font: 500 14px/1.3 var(--head); cursor: pointer; transition: color .15s; }
.nav [data-page=settings] { margin: auto 0 12px; }
.nav button:hover, .nav button[aria-current] { color: var(--ink); }
.nav button:focus-visible { outline-offset: -2px; }
.nav b { font-weight: inherit; }
.nav .ic { width: 28px; height: 28px; transition: color .15s; }
.nav [aria-current] .ic { color: var(--red); }
/* Lies under the page you are on. */
.here { position: absolute; top: 0; left: 0; border-radius: var(--round); background: var(--lift); transition: transform .28s var(--ease), width .28s var(--ease), height .28s var(--ease); }
:host([data-theme=light]) .here { background: var(--sheet); }
/* The drips run a little further from the page you are on, or point at. */
.nav .ic path:first-child { transform: scaleY(.72); transform-origin: 0 14px; transition: transform .35s var(--ease); }
.nav button:hover .ic path:first-child, .nav [aria-current] .ic path:first-child { transform: none; }
.count { position: absolute; top: 4px; left: calc(50% + 9px); min-width: 18px; padding: 0 5px; border-radius: 4px; background: var(--stamp); color: var(--on); font: 700 13px/18px var(--text); }

/* The panel: the visits, beside the replay. The other pages have the whole sheet. */
.panel { flex: none; width: 304px; display: flex; flex-direction: column; }
.alone .panel { display: none; }
.panel > .cap { flex: none; padding: 0 20px; line-height: 64px; }
.wait { padding: 8px 20px; }
.wait .sk { height: 24px; margin-bottom: 16px; }
/* The trash, at the bottom of the list. In the trash it is the way back. */
.folder { flex: none; display: flex; align-items: center; gap: 10px; min-height: 44px; margin: auto 8px 8px; padding: 0 12px; border: 0; border-radius: var(--round); background: none; color: var(--ink-2); text-align: left; cursor: pointer; transition: background .15s, color .15s; }
.folder:hover { background: var(--lift); color: var(--ink); }
.folder:focus-visible { outline-offset: -2px; }
.folder .n { margin-left: auto; color: var(--ink-3); }
/* What just happened. The slab slides out from under the edge of the sheet. */
.toast { position: absolute; z-index: 10; top: 8px; right: 36px; max-width: calc(100% - 72px); clip-path: inset(0 0 -40px); pointer-events: none; }
.slab { position: relative; isolation: isolate; display: flex; align-items: center; gap: 14px; min-height: 48px; padding: 7px 8px 7px 20px; border-radius: 0 0 var(--round) var(--round); background: var(--bar); line-height: 1.4; visibility: hidden; transform: translateY(calc(-100% - 26px)); transition: transform .3s var(--ease), visibility 0s .3s; }
.slab.on { visibility: visible; transform: none; transition-delay: 0s; pointer-events: auto; }
.told { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.slab .btn { min-height: 32px; border-radius: 6px; background: color-mix(in srgb, transparent, currentColor 12%); }
.slab .btn:hover { background: color-mix(in srgb, transparent, currentColor 22%); }
.slab .btn.icon { width: 32px; background: none; }
.slab .btn.icon:hover { background: color-mix(in srgb, transparent, currentColor 12%); }
.slab .btn + .btn { margin-left: -6px; }
.slab .btn .ic { width: 14px; height: 14px; }
/* Red all over is something that went wrong. */
.slab.failed, .slab.failed .btn { color: var(--on); }
.slab.failed { background: var(--stamp); }
.slab.failed :focus-visible { outline-color: var(--on); }
.runs { position: absolute; top: 100%; left: 28px; width: 84px; height: 25px; overflow: hidden; visibility: hidden; pointer-events: none; }
.on.runny .runs { visibility: visible; }
.runs svg { display: block; width: 84px; height: 25px; fill: var(--red); overflow: visible; }
.failed .runs svg { fill: var(--stamp); }

/* Above the page: where you are, and the way to hide the panel. */
.crumb { flex: none; display: flex; align-items: center; gap: 10px; height: 64px; padding: 0 28px; font: 500 19px/1.3 var(--head); }
.crumb .btn { margin-left: -9px; }

/* The overview: each part under its title. */
.band { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; padding: 0 28px 38px; }
.band:first-child { padding-top: 8px; }
.band > div:first-child { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 20px; }
.lede { font: 500 32px/1.2 var(--head); text-wrap: balance; }
.lede .n { display: inline-block; }
.link { margin-left: auto; }
.key { display: flex; gap: 3ch; margin-left: auto; color: var(--ink-2); }
.key i { display: inline-block; width: 14px; height: 10px; margin-right: 1ch; background: var(--red); }
.key i.all { background: var(--bar); }
/* A row anywhere: its text lines up with the column, and its ground reaches a little further. */
.line { display: grid; align-items: center; gap: 0 16px; width: calc(100% + 24px); margin: 0 -12px; padding: 9px 12px; border: 0; border-radius: var(--round); background: none; text-align: left; cursor: pointer; transition: background .15s; }
.line:hover { background: var(--lift); }
.line:focus-visible { outline-offset: -2px; }
.problem > .line { grid-template-columns: 4ch 15ch minmax(0, 1.5fr) minmax(0, 1fr) 20px; }
.problem .n { text-align: right; }
.line[aria-expanded=true] .what { white-space: normal; overflow-wrap: anywhere; }
/* The icon without its blood, which is too small to be read here, and with the corner in the middle, so it turns in place. */
.chevron { display: grid; }
.chevron .ic { width: 20px; height: 20px; color: var(--ink-2); transition: transform .28s var(--ease), color .15s; }
.chevron path:first-child { display: none; }
.chevron path { stroke-width: 2.4; transform: translateY(4.15px); }
.line:hover .chevron .ic { color: var(--ink); }
.line[aria-expanded=true] .chevron .ic { color: var(--ink); transform: rotate(180deg); }
/* What is known about a problem, folded in below it. */
.fold { display: grid; grid-template-rows: 0fr; transition: grid-template-rows .28s var(--ease); }
.fold > div { min-height: 0; overflow: hidden; visibility: hidden; transition: visibility 0s .28s; }
[aria-expanded=true] + .fold { grid-template-rows: 1fr; }
[aria-expanded=true] + .fold > div { visibility: visible; transition-delay: 0s; }
.details { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 14px 40px; justify-items: start; padding: 2px 24px 28px calc(4ch + 16px); }
.details > * { width: 100%; }
.details > .from { grid-column: 1 / -1; overflow-wrap: anywhere; }
.btn.strong { width: auto; background: var(--ink); color: var(--ground); font-weight: 700; }
.btn.strong:hover { background: color-mix(in srgb, var(--ink), var(--ground) 14%); }
.details .line { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 11ch; padding-block: 5px; }
.details .line > :last-child { text-align: right; }
.shares { display: grid; gap: 10px; align-content: start; }
.sharing { display: grid; grid-template-columns: 12ch minmax(0, 1fr) auto; align-items: center; gap: 2px 14px; }
.sharing .name { grid-column: 1 / -1; }
.sharing .of { text-align: right; }
.meter { height: 8px; border-radius: 3px; background: var(--bar); overflow: hidden; }
.meter i { display: block; height: 100%; background: var(--ink-3); }
.name + .soft + .meter i { background: var(--red); }
#o-visits .line { grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr) minmax(0, 1fr) 12ch; gap: 0 24px; }
#o-visits .line > :last-child { text-align: right; }
#o-problems > p, #o-visits > p { margin-top: 9px; }

/* The chart. */
.well { position: relative; height: 296px; isolation: isolate; touch-action: pan-y; }
.well canvas { position: absolute; z-index: 1; top: 0; left: 0; color: var(--red); pointer-events: none; }
.days { position: absolute; inset: 0; display: grid; grid-template-columns: repeat(14, 1fr); }
.day { position: relative; padding: 0; border: 0; background: none; cursor: pointer; }
.day::before { content: ""; position: absolute; inset: 0 0 28px; background: var(--lift); opacity: 0; transition: opacity .15s; }
.day:hover::before, .day:focus-visible::before { opacity: .8; }
.day:focus-visible { outline-offset: -2px; }
.day i { position: absolute; left: 1px; right: 1px; bottom: 28px; transition: height .4s var(--ease); }
.day .all { background: var(--bar); opacity: .62; }
.day .bad { display: none; background: var(--red); }
.plain canvas { display: none; }
.plain .day i { left: 16%; right: 16%; }
.plain .day .bad { display: block; }
.day span { position: absolute; z-index: 2; left: 0; right: 0; bottom: 0; line-height: 22px; color: var(--ink-3); white-space: nowrap; }
.day.now span { color: var(--ink); }
.tip { position: absolute; z-index: 5; top: 0; left: 0; padding: 2px .8ch; background: var(--ground); white-space: nowrap; opacity: 0; pointer-events: none; transition: opacity .12s; }
.tip.on { opacity: 1; }

/* The visits, in the panel. */
.rail { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; padding: 0 8px; }
.tools { padding: 0 12px 12px; }
.seek { position: relative; }
.seek .btn { position: absolute; right: -10px; bottom: 0; }
.seek .btn .ic { width: 22px; height: 22px; }
.seek .btn:hover, .seek .btn.on { background: none; }
.seek .btn[aria-expanded=true] { color: var(--ink); }
.seek .btn.on { color: var(--red-text); }
.find { position: relative; display: block; }
.find .ic { position: absolute; top: 10px; left: -2px; width: 22px; height: 22px; color: var(--ink-3); }
.find:focus-within .ic { color: var(--red); }
.find input { width: 100%; height: 38px; padding: 0 34px 0 28px; border: 0; border-bottom: 1px solid var(--line-lit); border-radius: 0; background: none; appearance: none; transition: border-color .15s; }
.find input:hover { border-color: var(--ink-2); }
.find input:focus { outline: none; border-color: var(--red); box-shadow: 0 1px var(--red); }
.find input::placeholder { color: var(--ink-3); opacity: 1; }
.find input::-webkit-search-cancel-button { display: none; }
/* The filters hang from the search, over the list. In a low window they scroll. */
.filters { position: absolute; z-index: 5; top: 46px; left: 8px; right: 8px; max-height: calc(100% - 46px); padding: 10px 12px 14px; overflow: hidden auto; overscroll-behavior: contain; border-radius: var(--round); background: var(--lift); box-shadow: 0 6px 24px rgb(0 0 0 / .35); }
.part + .part { margin-top: 8px; }
.picks { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 2px; }
.pick { display: inline-flex; align-items: center; gap: 1ch; max-width: 100%; min-height: 30px; padding: 2px 10px; border: 0; border-radius: var(--round); background: var(--bar); color: var(--ink-1); cursor: pointer; transition: background .15s, color .15s; }
.pick .n { color: var(--ink-2); }
.pick.none { color: var(--ink-2); }
.pick:hover { background: color-mix(in srgb, var(--bar), var(--ink) 12%); }
.pick[aria-pressed=true] { background: var(--ink); color: var(--ground); }
.pick[aria-pressed=true] .n { color: inherit; }
.pick:focus-visible { outline-offset: -2px; }
.pick[aria-pressed=true]:focus-visible { outline-color: var(--red); }
/* The site's tabs. */
.seg { display: flex; flex-wrap: wrap; gap: 2.2ch; margin: 20px 0 4px; }
.seg button { position: relative; padding: 0 0 5px; border: 0; border-bottom: 1px solid var(--line-lit); background: none; color: var(--ink-2); letter-spacing: .04em; text-transform: uppercase; white-space: nowrap; cursor: pointer; transition: color .15s, border-color .15s; }
.seg button::before { content: ""; position: absolute; inset: -9px -1.1ch -8px; }
.seg button::after { content: ""; position: absolute; inset: auto 0 -2px; height: 3px; background: var(--red); filter: url(#ink); transform: scaleX(0); transform-origin: 0 50%; transition: transform .28s var(--ease); }
.seg button:hover, .seg button[aria-pressed=true] { color: var(--ink); }
.seg button[aria-pressed=true] { border-color: transparent; }
.seg button[aria-pressed=true]::after { transform: none; }
/* As wide as the search above them, and on one line in the narrowest panel. */
#which { flex-wrap: nowrap; gap: 1.2ch; font: 500 14px/1.6 var(--head); }
#which button { flex: 1 0 auto; letter-spacing: 0; word-spacing: -.3ch; text-align: left; }
#which button::before { inset-inline: -.6ch; }
.btn.chip { justify-content: space-between; width: 100%; margin-top: 12px; }
.chip .ic { width: 17px; height: 17px; }
#alike { margin-top: 8px; }
/* What the visits are grouped by. The choices lie over the list, as the filters do. */
.by { position: relative; margin-top: 12px; }
.by > .btn { justify-content: space-between; width: 100%; }
.by .chevron { margin-right: -4px; }
.by .btn:hover .chevron .ic { color: var(--ink); }
.by .btn[aria-expanded=true] .chevron .ic { color: var(--ink); transform: rotate(180deg); }
.menu { position: absolute; z-index: 6; top: calc(100% + 4px); left: 0; right: 0; padding: 6px; border-radius: var(--round); background: var(--bar); box-shadow: 0 6px 24px rgb(0 0 0 / .35); }
.menu button { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 36px; padding: 4px 10px; border: 0; border-radius: 6px; background: none; color: var(--ink-1); text-align: left; cursor: pointer; }
.menu button:hover, .menu button:focus { background: color-mix(in srgb, var(--bar), var(--ink) 12%); color: var(--ink); }
.menu button:focus-visible { outline-offset: -2px; }
.menu .ic { flex: none; width: 18px; height: 18px; visibility: hidden; }
.menu [aria-checked=true] .ic { visibility: visible; color: var(--red-text); }
.list { position: relative; flex: 1; min-height: 0; overflow: hidden auto; }
.list:focus { outline: none; }
.glide { position: absolute; top: 0; left: 0; right: 0; border-radius: var(--round); background: var(--lift); transition: transform .32s var(--ease), height .32s var(--ease); }
.row { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 12px; width: 100%; padding: 9px 12px 10px; border: 0; border-radius: var(--round); background: none; text-align: left; color: var(--ink-1); cursor: pointer; }
.item { position: relative; }
/* One that went fine is a single line, until it is open. */
.row.fine { padding-block: 6px; }
.row.fine:not([aria-current]) .strip { display: none; }
/* A group of visits. Its heading stays while they go by. */
.bunched { scroll-padding-top: 46px; }
.heading { position: sticky; top: 0; z-index: 2; display: grid; grid-template-columns: minmax(0, 1fr) auto 20px; align-items: center; gap: 0 10px; width: 100%; min-height: 46px; padding: 8px 8px 8px 12px; border: 0; border-radius: var(--round); background: var(--sheet); text-align: left; cursor: pointer; transition: background .15s; }
.heading:hover { background: var(--lift); }
.heading:hover .chevron .ic { color: var(--ink); }
.heading:focus-visible { outline-offset: -2px; }
.heading .n { color: var(--ink-2); }
.heading[aria-expanded=true] .chevron .ic { color: var(--ink); transform: rotate(180deg); }
.heading[aria-expanded=true] + .fold { margin-bottom: 14px; }
/* It only moves when someone pressed it, not when the list is drawn again. */
.bunch:not(.pressed) > .fold, .bunch:not(.pressed) > .fold > div { transition: none; animation: none; }
.bunched .row[aria-current] { background: var(--lift); }
.bunched .row[aria-current] .report { background: var(--lift); }
/* One press, on the row itself. A finger has nothing to point with, so there it always shows. */
.quick { position: absolute; top: 2px; right: 4px; display: grid; place-items: center; width: 36px; height: 34px; padding: 0; border: 0; border-radius: var(--round); background: none; color: var(--ink-2); opacity: 0; cursor: pointer; transition: opacity .12s, color .15s; }
.quick:hover { color: var(--red-text); }
.binned .quick:hover { color: var(--ink); }
.quick .ic { width: 22px; height: 22px; }
.when { transition: opacity .12s; }
.item:hover .quick, .quick:focus-visible { opacity: 1; }
.item:hover .when, .item:has(.quick:focus-visible) .when { opacity: 0; }
@media (hover: none) {
  .quick, .item:hover .quick { opacity: 1; width: 44px; height: 44px; top: 0; right: 0; }
  .item:hover .when { opacity: 1; }
  .row { padding-right: 48px; }
}
.item:hover .row, .row[aria-current] { color: var(--ink); }
.item:hover .strip::before { background: var(--ink-2); }
.row:focus-visible { outline-offset: -2px; }
.row > * { grid-column: 1 / -1; }
.row > .who { grid-column: 1; }
.row > .when { grid-column: 2; color: var(--ink-3); }
.row .says { display: -webkit-box; overflow: hidden; overflow-wrap: anywhere; -webkit-box-orient: vertical; -webkit-line-clamp: 3; }
.list > .soft { padding: 18px 12px; }
.list > .link { margin: 6px 12px 18px; }
.list > .soft + .link { margin-top: -18px; }
.list > .soft[hidden] + .link { margin-top: 6px; }
/* A visit as one line. What went wrong stands up from it. */
.strip { position: relative; display: block; height: 18px; margin: 3px 0; }
.strip::before { content: ""; position: absolute; top: 8.5px; left: 0; right: 0; height: 1px; background: var(--line-lit); transition: background .15s; }
/* Once is a dot. More often is a plate with the number, as long as it went on. */
.strip i { position: absolute; top: 50%; width: 9px; height: 9px; border-radius: 9px; background: var(--stamp); color: var(--on); font: 700 13px/18px var(--text); text-align: center; transform: translate(-50%, -50%); }
.strip i:not(:empty) { min-width: 18px; height: 18px; border-radius: 4px; }
.strip .rage { background: var(--tan); }
.strip .report { border: 2px solid var(--ink); background: var(--ground); color: var(--ink); line-height: 14px; }
.strip .moment { background: var(--ink); color: var(--ground); }
/* Only the steps of it were kept. */
.strip.bare::before, .item:hover .strip.bare::before { background: repeating-linear-gradient(90deg, var(--line-lit) 0 4px, transparent 4px 8px); }
/* Where the replay is. Thin, so the number behind it can still be read. */
.strip .at { z-index: 1; width: 2px; height: 18px; border-radius: 1px; background: var(--ink); box-shadow: 0 0 0 2px var(--lift); }
/* The one that is open. */
.main > .watch { display: flex; overflow: hidden; }
.open { flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; padding: 0 28px 20px; }
.view { --least: 0; --inset: 0; flex: 1; min-height: 0; display: flex; flex-direction: column; }
#close { display: none; }

/* What to say when there is nothing. */
.page { display: grid; grid-template-columns: minmax(0, 860px); gap: 12px; align-content: start; padding: 14px 28px 40px; }
/* The line above says it, except on a phone. */
.page .head { display: none; }
.page p { text-wrap: pretty; }

/* The settings. Everything lies on the same columns, so the edges of one row are those of the next. */
#settings { --between: 20px; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 40px var(--between); }
#settings .cap { margin-bottom: 14px; }
.six { grid-column: span 6; }
.four { grid-column: span 4; }
.two { grid-column: span 2; display: grid; gap: 28px var(--between); align-content: start; }
#settings .top { display: flex; align-items: baseline; justify-content: space-between; gap: 4px 20px; }
#settings .seg { margin: 0; }
#settings .link { display: block; margin: 8px 0 0; padding: 4px 0; }
/* Small pictures to pick from. */
.pics { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); align-items: start; gap: var(--between); }
.four .pics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.pic { padding: 0; border: 0; border-radius: var(--round); background: none; color: var(--ink-2); text-align: left; cursor: pointer; transition: color .15s; }
.pic:hover, .pic[aria-pressed=true] { color: var(--ink); }
.pic:focus-visible { outline-offset: 8px; }
.shot { position: relative; display: block; aspect-ratio: 2; max-height: 300px; margin-bottom: 12px; border-radius: var(--round); outline: 2px solid transparent; outline-offset: 3px; background: var(--box); overflow: hidden; transition: outline-color .15s; }
.pic:hover .shot { outline-color: var(--line-lit); }
.pic[aria-pressed=true] .shot { outline-color: var(--red); }
.shot .well { height: auto; pointer-events: none; }
.shot > .well { position: absolute; inset: 14px; }
.shot .day i { bottom: 0; }
.mini { position: absolute; inset: 0; display: flex; padding: 8px 8px 8px 0; color-scheme: dark; ${DARK} background: var(--ground); }
.mini[data-look=light] { color-scheme: light; ${LIGHT} }
.mini + .mini { clip-path: polygon(62% 0, 100% 0, 100% 100%, 38% 100%); }
.m-side { flex: none; width: 34px; display: flex; flex-direction: column; align-items: center; gap: 11px; padding-top: 6px; }
.m-side i { width: 12px; height: 10px; border-radius: 3px; background: var(--bar); }
.m-side i:first-child { height: 14px; background: var(--red); }
.m-sheet { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 9px; padding: 14px; border-radius: 7px; background: var(--sheet); }
.m-sheet > b, .m-sheet > i { flex: none; height: 6px; border-radius: 3px; background: var(--lift); }
.m-sheet > b { width: 46%; height: 9px; background: var(--bar); }
.m-sheet .well { flex: 1; min-height: 0; }
/* What the server keeps. */
#kept { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 28px var(--between); }
.seg button:disabled { cursor: default; }
.seg button:disabled:not([aria-pressed=true]) { opacity: .5; }
#keeping { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 28px var(--between); }
#keeping > :last-child { grid-column: span 2; }
#keeping p { max-width: 68ch; margin-top: 12px; }
.seg button.sure { color: var(--red-text); }
#kept .lede { font-size: 26px; margin-top: -4px; }
#kept .top .cap { margin: 0; }
.bone { display: inline-block; max-width: 100%; height: 1em; border-radius: 4px; vertical-align: -.15em; }
.room { height: 8px; margin: 10px 0 12px; border-radius: 3px; background: var(--bar); }
.room i { display: block; height: 100%; background: var(--ink-2); filter: url(#ink); }

/* The shortcuts, over everything. */
.help { width: min(560px, calc(100vw - 32px)); max-height: calc(100dvh - 32px); padding: 14px 28px 28px; border: 0; border-radius: 12px; background: var(--sheet); color: var(--ink); overflow: auto; }
.help::backdrop { background: rgb(0 0 0 / .6); }
.help .top { display: flex; align-items: center; justify-content: space-between; }
.help .top .btn { margin-right: -10px; }
.help h3 { margin: 14px 0 6px; }
.help dl { margin: 0; }
.help dl div { display: grid; grid-template-columns: 19ch minmax(0, 1fr); gap: 16px; padding: 4px 0; }
.help dd { margin: 0; color: var(--ink-1); }
kbd { display: inline-block; min-width: 26px; padding: 0 .7ch; border-radius: 4px; background: var(--lift); font: inherit; text-align: center; white-space: nowrap; }

@container (max-width: 1000px) {
  .panel { width: 264px; }
  .lede { font-size: 28px; }
  .m-sheet > i:last-child { display: none; }
}
@container (max-width: 920px) {
  .four, .two { grid-column: span 6; }
  #keeping { grid-template-columns: minmax(0, 1fr); }
  #keeping > :last-child { grid-column: auto; }
  .six .shot { aspect-ratio: 3 / 2; }
  .two, #kept { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  #kept > :first-child { grid-column: 1 / -1; }
  .problem > .line { grid-template-columns: 4ch 13ch minmax(0, 2fr) minmax(0, 1fr) 20px; }
  .details { grid-template-columns: minmax(0, 1fr); }
}
@container (max-width: 520px) { .two, #kept { grid-template-columns: minmax(0, 1fr); } }
/* A phone. The pages are tabs at the top, and the one you are on grows out of the sheet. A visit opens in place of the list. */
@container (max-width: 760px) {
  .app { flex-direction: column; }
  /* On the right there is room for the foot of the last tab beside the corner of the sheet. */
  .side { width: auto; flex-direction: row; align-items: center; gap: 18px; padding: 6px 24px 0 12px; }
  .logo, .leave:not([hidden]) + .logo { margin: 0; }
  .leave { width: 44px; margin: 0 -10px 0 -12px; }
  .leave b { display: none; }
  .leave .ic { width: 24px; height: 24px; }
  .nav { flex-direction: row; gap: 0; }
  .nav button { flex: 1; gap: 1px; min-width: 0; height: 60px; padding: 0 0 2px; font-size: 13px; }
  .nav [data-page=settings] { margin: 0; }
  .here { border-radius: 12px 12px 0 0; background: var(--sheet); }
  /* Its feet, that curve out into the sheet. */
  .here::before, .here::after { content: ""; position: absolute; bottom: 0; width: 12px; height: 12px; background: radial-gradient(circle at var(--from) 0, transparent 11.5px, var(--sheet) 12px); }
  .here::before { --from: 0; right: 100%; }
  .here::after { --from: 100%; left: 100%; }
  .panel, .main { width: auto; margin: 0; border-radius: 12px 12px 0 0; }
  .main { flex: 1; }
  .panel { flex: 1; order: 1; min-height: 0; padding-top: 12px; }
  .app:not(.binned) .panel > .cap, .crumb { display: none; }
  .panel > .cap { line-height: 40px; }
  /* The list has the screen. What is left of the page is the word that the server is gone. */
  .app:not(.alone) .main { flex: none; border-radius: 0; }
  .app:not(.alone) .main > section { display: none; }
  .find input { height: 44px; }
  .find .ic { top: 13px; }
  .filters { top: 52px; max-height: calc(100% - 52px); }
  .pick, .menu button { min-height: 44px; }
  .row.fine { padding-block: 11px; }
  .down { padding-inline: 16px; }
  .band { gap: 12px; padding: 0 16px 36px; }
  .band:first-child, .page { padding: 24px 16px 36px; }
  .page .head { display: block; }
  .key { width: 100%; gap: 2ch; margin: 6px 0 0; white-space: nowrap; }
  .band .link { margin-left: 0; }
  .well { height: 220px; }
  .day span { font: 500 13px/22px var(--head); }
  .day.now span { left: auto; }
  .problem > .line { grid-template-columns: 3ch minmax(0, 1fr) 20px; padding-block: 11px; }
  .problem .what, .problem .alike { grid-column: 2 / -1; white-space: normal; overflow-wrap: anywhere; }
  .problem .alike:empty { display: none; }
  .chevron { grid-column: 3; grid-row: 1; }
  .details { grid-template-columns: minmax(0, 1fr); gap: 18px; padding: 2px 0 26px; }
  .details .line { min-height: 44px; }
  #o-visits .line { grid-template-columns: minmax(0, 1fr) auto; padding-block: 11px; }
  #o-visits .what { grid-column: 1 / -1; grid-row: 2; }
  #o-visits .strip { display: none; }
  /* Within reach of the thumb, with room below it for the blood. */
  .toast { top: auto; right: 16px; bottom: 30px; left: 16px; max-width: none; clip-path: none; }
  .slab { padding: 4px 4px 4px 16px; border-radius: var(--round); transform: translateY(calc(100% + 30px)); }
  /* So the list does not show in pieces between the runs. */
  .slab::before { content: ""; position: absolute; z-index: -1; inset: 100% -16px -30px; background: var(--sheet); }
  .slab .btn { min-height: 44px; }
  .slab .btn.icon { width: 44px; }
  .open { padding: 8px 16px 16px; }
  #close { display: inline-flex; align-self: flex-start; margin: 0 0 6px -8px; padding: 4px 8px; }
  #settings { --between: 12px; gap: 32px var(--between); }
  #settings .head { grid-column: 1 / -1; margin-bottom: -18px; }
  #settings .seg button { min-height: 32px; }
  #settings .link { min-height: 44px; }
  #settings .six > .top { flex-wrap: wrap; margin-bottom: 14px; }
  #settings .six > .top .cap { margin: 0; }
  .shot { aspect-ratio: 3 / 2; }
  .six .shot { aspect-ratio: 5 / 6; }
  .shot > .well { inset: 10px; }
  .mini { padding: 4px 4px 4px 0; }
  .m-side { width: 18px; gap: 7px; }
  .m-side i { width: 8px; height: 6px; }
  .m-side i:first-child { height: 9px; }
  .m-sheet { gap: 6px; padding: 8px; }
  .help { padding-inline: 16px; }
  .help dl div { grid-template-columns: 17ch minmax(0, 1fr); gap: 10px; }
}
@container (max-width: 370px) {
  .logo { display: none; }
  /* With nothing before it, the first tab needs room for its foot as well. */
  .leave[hidden] ~ .nav { margin-left: 12px; }
}
/* Movement goes. Colour changes stay. */
@media (prefers-reduced-motion: reduce) {
  .slab { transform: none; opacity: 0; transition: opacity .15s, visibility 0s .15s; }
  .slab.on { opacity: 1; }
  .sk { animation: none; }
  .nav .ic path:first-child, .here, .glide, .day i, .leave .ic, .seg button::after, .fold, .fold > div { transition: none; }
  .chevron .ic { transition: color .15s; }
  [aria-expanded=true] + .fold > div { animation: appear .15s; }
  .leave:hover .ic { transform: none; }
}`;
