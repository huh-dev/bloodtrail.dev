// The look of the player and the dashboard. They live in a shadow root, so none of this reaches the app
// around them. Set `--bloodtrail-font` and `--bloodtrail-accent` from outside.

export const BASE = `:host { display: flex; flex-direction: column; box-sizing: border-box; flex: 1 1 auto; height: 100%; min-height: var(--least, 480px); container-type: inline-size; overflow: clip; text-align: start; letter-spacing: normal; text-transform: none; font: 400 15px/1.5 var(--bloodtrail-font, inherit);
  color-scheme: dark; color: var(--ink); background: var(--ground);
  --ground: #0a0a0a; --box: #131211; --lift: #1d1b1a; --line: #343230; --line-lit: #6a655e;
  --red: var(--bloodtrail-accent, #dc1f3a); --red-text: #f4606f; --amber: #f0b44c; --amber-text: #f0b44c;
  --ink: #fff; --ink-2: #b3afab;
  --page: #3a3633; --page-lit: #5a544f; --deep: #2a0f14; --shade: rgb(0 0 0 / .65);
  --ease: cubic-bezier(.16, 1, .3, 1); }
:host([hidden]) { display: none; }
:host([data-theme=light]) { color-scheme: light;
  --ground: #fff; --box: #f7f5f3; --lift: #ebe8e5; --line: #dcd8d4; --line-lit: #88827b;
  --red-text: #b3122a; --amber: #d08600; --amber-text: #805000;
  --ink: #1a1817; --ink-2: #5f5a55;
  --page: #dcd7d2; --page-lit: #c2bbb4; --deep: #fdecee; --shade: rgb(0 0 0 / .18); }
* { box-sizing: border-box; }
[hidden] { display: none !important; }
.app { flex: 1; min-height: 0; display: flex; flex-direction: column; }
h2, p, ul { margin: 0; padding: 0; }
ul { list-style: none; }
button, input { font: inherit; color: inherit; }
a { color: inherit; text-decoration: none; }
code { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: .93em; }
::selection { background: var(--red); color: #fff; }
:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
* { scrollbar-color: var(--line-lit) transparent; scrollbar-width: thin; }

.btn { display: inline-flex; flex: none; align-items: center; justify-content: center; min-height: 36px; margin: 0; padding: 4px 14px; border: 1px solid var(--line-lit); border-radius: 4px; background: transparent; cursor: pointer; transition: background .15s, border-color .15s, color .15s; }
.btn:hover { border-color: var(--ink); }
.btn:active { background: var(--lift); }
.btn:disabled { opacity: .35; pointer-events: none; }
.btn.quiet { border-color: transparent; color: var(--ink-2); }
.btn.quiet:hover { color: var(--ink); border-color: var(--line-lit); }
.btn.sure { border-color: var(--red); background: var(--red); color: #fff; }
.btn.icon { width: 36px; padding: 0; }
.btn svg { flex: none; width: 20px; height: 20px; }
.hint { color: var(--ink-2); }
.bad { color: var(--red-text); }
.warn { color: var(--amber-text); }
@container (max-width: 760px) { .btn { min-height: 44px; } .btn.icon { width: 44px; } }
@media (prefers-reduced-motion: reduce) { .btn { transition-property: background-color, border-color, color; } }`;

export const PLAYER = `.btn.round { width: 44px; min-height: 44px; padding: 0; background: var(--red); border-color: var(--red); color: #fff; }
.btn.round:hover { border-color: var(--red); background: color-mix(in srgb, var(--red), #000 18%); }
.btn.round:active { background: color-mix(in srgb, var(--red), #000 32%); }
.stage { position: relative; flex: 1; min-height: 200px; margin: 20px; display: grid; place-items: center; }
.stage .hint { position: absolute; padding: 16px; text-align: center; text-wrap: balance; }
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
