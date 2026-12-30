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
.wait { width: min(100%, 860px); height: min(100%, 520px); border-radius: 4px; background: var(--box); animation: wait 1.2s ease-in-out infinite alternate; }
@keyframes wait { to { opacity: .45; } }
.frame { position: absolute; border: 1px solid var(--line); border-radius: 4px; overflow: hidden; background: var(--box); }
.address { display: flex; align-items: center; justify-content: space-between; gap: 16px; height: 34px; padding: 0 12px; border-bottom: 1px solid var(--line); font-size: 13px; white-space: nowrap; }
.address span { overflow: hidden; text-overflow: ellipsis; }
.address span + span { flex: none; max-width: 50%; color: var(--ink-2); }
.screen { transform-origin: 0 0; }
.screen iframe { display: block; border: 0; background: #fff; }
.replayer-mouse::after { background: var(--red) !important; }
.broke { position: absolute; right: 12px; bottom: 12px; padding: 6px 12px; border-radius: 4px; background: var(--red); color: #fff; }

.skipped { position: absolute; bottom: 12px; left: 12px; padding: 6px 12px; border: 1px solid var(--line-lit); border-radius: 4px; background: var(--ground); white-space: nowrap; pointer-events: none; }
.skipped:empty { opacity: 0; }

.deck { flex: none; padding: 14px 20px 16px; border-top: 1px solid var(--line); background: var(--box); }
.said { max-height: 70px; margin-bottom: 12px; overflow-y: auto; overflow-wrap: anywhere; }
.controls { display: flex; align-items: center; gap: 12px; }
.now { flex: 1; min-width: 0; padding-left: 6px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 19px; line-height: 1.35; }
.now small { margin-left: 14px; color: var(--ink-2); font-size: 15px; }
.clock { color: var(--ink-2); font-variant-numeric: tabular-nums; white-space: nowrap; }
#speed { min-width: 52px; }

.lanes { position: relative; height: 72px; margin-top: 14px; }
#pages span { position: absolute; top: 0; height: 30px; padding: 0 10px; overflow: hidden; border-left: 2px solid var(--box); background: var(--page); font-size: 13px; line-height: 30px; text-overflow: ellipsis; white-space: nowrap; transition: background .15s; }
#pages span.on { background: var(--page-lit); }
#pages span.tight { padding: 0; }
#marks i { position: absolute; top: 47px; width: 3px; height: 14px; margin-left: -1.5px; background: var(--ink-2); }
#marks .fill, #marks .submit { background: #7d7770; }
#marks .error, #marks .rage, #marks .report { z-index: 1; top: 42px; width: 12px; height: 24px; margin-left: -6px; border: 1px solid var(--box); border-radius: 4px; }
#marks .error { background: var(--red); }
#marks .rage { background: var(--amber); }
#marks .report { background: var(--ink); }
/* The whole timeline is one slider. Its thumb is the line that shows where the replay is. */
#seek { position: absolute; z-index: 2; inset: 0 -7px; width: calc(100% + 14px); height: 100%; margin: 0; background: none; cursor: pointer; appearance: none; touch-action: pan-y; }
#seek::-webkit-slider-runnable-track { height: 100%; }
#seek::-webkit-slider-thumb { appearance: none; width: 14px; height: 72px; border: 0; border-radius: 0; background: radial-gradient(circle at 7px 6px, var(--ink) 5.500px, transparent 6px), linear-gradient(var(--ink), var(--ink)) center / 2px 100% no-repeat; }
#seek::-moz-range-thumb { width: 14px; height: 72px; border: 0; border-radius: 0; background: radial-gradient(circle at 7px 6px, var(--ink) 5.500px, transparent 6px), linear-gradient(var(--ink), var(--ink)) center / 2px 100% no-repeat; }
.tip { position: absolute; z-index: 3; bottom: calc(100% + 6px); max-width: 420px; padding: 5px 10px; overflow: hidden; border: 1px solid var(--line-lit); border-radius: 4px; background: var(--ground); font-size: 13px; text-overflow: ellipsis; white-space: nowrap; pointer-events: none; }

@container (max-width: 760px) {
  .stage { margin: 12px 16px; }
  .deck { padding: 12px 16px; }
  .controls { flex-wrap: wrap; gap: 8px; }
  .now { order: 1; flex: 1 0 100%; display: -webkit-box; padding: 0; white-space: normal; font-size: 16px; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
  .now small { font-size: 13px; }
  .clock { margin-left: auto; font-size: 13px; }
  #show { order: 1; }
}
/* Movement goes. Colour changes stay. */
@media (prefers-reduced-motion: reduce) {
  .wait { animation: none; }
  .screen .replayer-mouse, .screen .replayer-mouse::after { transition-duration: .01ms !important; animation: none !important; }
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
