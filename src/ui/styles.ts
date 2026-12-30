// The look of the player and the dashboard, the same as the site's. They live in a shadow root, so none of this
// reaches the app around them. Set `--bloodtrail-font` and `--bloodtrail-accent` from outside.

export const BASE = `:host { display: flex; flex-direction: column; box-sizing: border-box; flex: 1 1 auto; height: 100%; min-height: var(--least, 480px); container-type: inline-size; overflow: clip; text-align: start; letter-spacing: normal; text-transform: none; font: 400 15px/1.6 var(--text); font-variant-ligatures: none; font-variant-numeric: tabular-nums; -webkit-font-smoothing: antialiased;
  color-scheme: dark; color: var(--ink); background: var(--ground);
  --text: var(--bloodtrail-font, "Bloodtrail Text", ui-monospace, Menlo, Consolas, monospace);
  --head: var(--bloodtrail-font, "Bloodtrail Head", "Bloodtrail Text", ui-monospace, Menlo, Consolas, monospace);
  --ground: #0a0a0a; --box: #131211; --lift: #1d1b1a; --line-lit: #505050; --bar: #2b2927; --dot: #777;
  --red: var(--bloodtrail-accent, #dc1f3a); --red-text: #f4475f; --stamp: #e8324c; --tan: #d9c594; --tan-text: #d9c594; --on: #0a0a0a;
  --ink: #fff; --ink-1: #e6e6e6; --ink-2: #a2a2a2; --ink-3: #8c8c8c;
  --ease: cubic-bezier(.16, 1, .3, 1); }
:host([hidden]) { display: none; }
:host([data-theme=light]) { color-scheme: light;
  --ground: #fff; --box: #f6f4f1; --lift: #ece8e3; --line-lit: #a39d96; --bar: #e0dbd4; --dot: #8b857e;
  --red-text: #b3122a; --tan: #d6b765; --tan-text: #745a12;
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
* { scrollbar-color: var(--line-lit) transparent; scrollbar-width: thin; }

.ic { flex: none; width: 20px; height: 20px; fill: currentColor; overflow: visible; }
.soft { color: var(--ink-2); }
.bad { color: var(--red-text); }
.warn { color: var(--tan-text); }
.cut { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* Black capitals on ink. Red is something that broke, tan is someone who kept clicking. */
.stamp { position: relative; display: inline-block; padding: 0 calc(.5ch - .04em) 0 .5ch; color: var(--on); font-weight: 700; line-height: 1.35; letter-spacing: .04em; text-transform: uppercase; white-space: nowrap; isolation: isolate; }
.stamp::before { content: ""; position: absolute; z-index: -1; inset: 0; border-radius: 2px; background: var(--stamp); filter: url(#ink); }
.stamp.rage::before { background: var(--tan); filter: url(#ink-2); }
.stamp.wrote::before { background: var(--ink-3); filter: url(#ink-2); }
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
.btn.round .ic { width: 26px; height: 26px; }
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
.foot { position: sticky; bottom: -14px; display: flex; flex-wrap: wrap; align-items: center; gap: 2px 2ch; margin: 6px -16px -14px; padding: 8px 16px 14px; background: var(--ground); }
.foot .btn { min-width: 29ch; background: var(--ink); color: var(--ground); font-weight: 700; }
.foot .btn:hover { background: color-mix(in srgb, var(--ink), var(--ground) 14%); }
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
.knob { position: absolute; z-index: 3; top: 30px; left: -8px; width: 16px; height: 16px; border-radius: 50%; background: var(--ink); box-shadow: 0 0 0 3px var(--ground); pointer-events: none; }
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
.stop small { color: var(--ink-2); font-size: inherit; -webkit-line-clamp: 1; }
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

export const DASHBOARD = `.top { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 12px 20px; padding: 10px 20px; border-bottom: 1px solid var(--line); }
.down { flex: none; padding: 9px 20px; border-bottom: 1px solid var(--line); background: var(--deep); }
.pick { position: relative; flex: 0 1 620px; min-width: 0; display: flex; align-items: center; gap: 8px; }
.btn.chosen { flex: 1; min-width: 0; justify-content: space-between; gap: 12px; padding: 4px 12px; text-align: left; }
#picked { flex: 1; min-width: 0; display: flex; gap: 12px; }
#picked span { white-space: nowrap; }
#picked .who { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; color: var(--ink-2); }
.menu { position: absolute; z-index: 5; top: calc(100% + 6px); left: 44px; right: 44px; max-height: min(520px, 70dvh); overflow-y: auto; border: 1px solid var(--line-lit); border-radius: 4px; background: var(--box); box-shadow: 0 18px 40px var(--shade); animation: open .16s var(--ease); }
@keyframes open { from { opacity: 0; transform: translateY(-6px); } }
.menu .hint { padding: 16px; }
.check { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 16px; border-bottom: 1px solid var(--line); color: var(--ink-2); cursor: pointer; }
.check:hover { color: var(--ink); }
.check input { width: 16px; height: 16px; margin: 0; accent-color: var(--red); }
.item { width: 100%; margin: 0; border: 0; background: none; text-align: start; cursor: pointer; display: grid; grid-template-columns: minmax(0, 1fr) 160px; gap: 4px 16px; align-items: center; padding: 11px 16px; border-bottom: 1px solid var(--line); transition: background .15s; }
li:last-child .item { border-bottom: 0; }
.item:hover { background: var(--lift); }
.item[aria-current] { background: var(--lift); }
.item:focus-visible { outline-offset: -2px; }
.item > * { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.item .who { color: var(--ink-2); }
.item .why { grid-column: 1 / -1; }
.strip { position: relative; height: 12px; background: var(--page); }
.strip i { position: absolute; top: 0; bottom: 0; min-width: 2px; }
.strip .page { border-left: 2px solid var(--box); background: var(--page); }
.strip .page:nth-of-type(even) { background: var(--page-lit); }
.strip .error, .strip .rage, .strip .report { width: 4px; margin-left: -2px; }
.strip .error { background: var(--red); }
.strip .rage { background: var(--amber); }
.strip .report { background: var(--ink); }

.view { --least: 0; flex: 1; min-height: 0; display: flex; flex-direction: column; }
.empty { margin: auto; display: grid; gap: 12px; padding: 40px 20px; }
.empty h2 { font-size: 22px; font-weight: 600; line-height: 1.3; }
.empty p { max-width: 58ch; color: var(--ink-2); }
@container (max-width: 760px) {
  .top { flex-wrap: wrap; padding: 10px 16px; }
  .pick { flex: 1 0 100%; gap: 4px; }
  .item { grid-template-columns: minmax(0, 1fr) 96px; }
  .menu { left: 0; right: 0; }
  #remove { margin-left: auto; }
}
@media (prefers-reduced-motion: reduce) { .menu { animation: none; } }`;

// rrweb 2.4.2 (MIT), its replay stylesheet unchanged.
export const RRWEB = `.replayer-wrapper{position:relative}.replayer-mouse{position:absolute;width:20px;height:20px;transition:left .05s linear,top .05s linear;background-size:contain;background-position:center center;background-repeat:no-repeat;background-image:url(data:image/svg+xml;base64,PHN2ZyBoZWlnaHQ9JzMwMHB4JyB3aWR0aD0nMzAwcHgnICBmaWxsPSIjMDAwMDAwIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIGRhdGEtbmFtZT0iTGF5ZXIgMSIgdmlld0JveD0iMCAwIDUwIDUwIiB4PSIwcHgiIHk9IjBweCI+PHRpdGxlPkRlc2lnbl90bnA8L3RpdGxlPjxwYXRoIGQ9Ik00OC43MSw0Mi45MUwzNC4wOCwyOC4yOSw0NC4zMywxOEExLDEsMCwwLDAsNDQsMTYuMzlMMi4zNSwxLjA2QTEsMSwwLDAsMCwxLjA2LDIuMzVMMTYuMzksNDRhMSwxLDAsMCwwLDEuNjUuMzZMMjguMjksMzQuMDgsNDIuOTEsNDguNzFhMSwxLDAsMCwwLDEuNDEsMGw0LjM4LTQuMzhBMSwxLDAsMCwwLDQ4LjcxLDQyLjkxWm0tNS4wOSwzLjY3TDI5LDMyYTEsMSwwLDAsMC0xLjQxLDBsLTkuODUsOS44NUwzLjY5LDMuNjlsMzguMTIsMTRMMzIsMjcuNThBMSwxLDAsMCwwLDMyLDI5TDQ2LjU5LDQzLjYyWiI+PC9wYXRoPjwvc3ZnPg==);border-color:transparent}.replayer-mouse:after{content:"";display:inline-block;width:20px;height:20px;background:#4950f6;border-radius:100%;transform:translate(-50%,-50%);opacity:.3}.replayer-mouse.active:after{animation:click .2s ease-in-out 1}.replayer-mouse.touch-device{background-image:none;width:70px;height:70px;border-width:4px;border-style:solid;border-radius:100%;margin-left:-37px;margin-top:-37px;border-color:#4950f600;transition:left 0s linear,top 0s linear,border-color .2s ease-in-out}.replayer-mouse.touch-device.touch-active{border-color:#4950f6;transition:left .25s linear,top .25s linear,border-color .2s ease-in-out}.replayer-mouse.touch-device:after{opacity:0}.replayer-mouse.touch-device.active:after{animation:touch-click .2s ease-in-out 1}.replayer-mouse-tail{position:absolute;pointer-events:none}@keyframes click{0%{opacity:.3;width:20px;height:20px}50%{opacity:.5;width:10px;height:10px}}@keyframes touch-click{0%{opacity:0;width:20px;height:20px}50%{opacity:.5;width:10px;height:10px}}`;
