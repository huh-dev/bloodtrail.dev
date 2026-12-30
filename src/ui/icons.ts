// The icons are solid plates with the detail cut out. The pages of the dashboard have the drips of the mark.
const PAGE = '24 26', SMALL = '20 20';
const ICONS = {
  overview: [PAGE, '<path fill-rule="evenodd" d="M2.5 10.2a1 1 0 0 1 1-1H7a1 1 0 0 1 1 1V12h1.5V6.2a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V12H16V2.2a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1V14a1 1 0 0 1-1 1h-17a1 1 0 0 1-1-1z"/><path class="run" d="M5.5 14.5V19a1.5 1.5 0 0 0 3 0V17.6a.9 .9 0 0 1 1.8 0V23a1.7 1.7 0 0 0 3.4 0V17.6a.9 .9 0 0 1 1.8 0V20.5a1.5 1.5 0 0 0 3 0V14.5z"/>'],
  replays: [PAGE, '<path fill-rule="evenodd" d="M4 2h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM9.3 5.3Q9.3 4.3 10.2 4.8L15.9 8Q16.7 8.5 15.9 9L10.2 12.2Q9.3 12.7 9.3 11.7z"/><path class="run" d="M5.5 14.5V20.5a1.5 1.5 0 0 0 3 0V17.6a.9 .9 0 0 1 1.8 0V23.5a1.7 1.7 0 0 0 3.4 0V17.6a.9 .9 0 0 1 1.8 0V19a1.5 1.5 0 0 0 3 0V14.5z"/>'],
  settings: [PAGE, '<path fill-rule="evenodd" d="M10.21 3.04L10.48 0.63L13.52 0.63L13.79 3.04L15.3 3.67L17.2 2.15L19.35 4.3L17.83 6.2L18.46 7.71L20.87 7.98L20.87 11.02L18.46 11.29L17.83 12.8L19.35 14.7L17.2 16.85L15.3 15.33L13.79 15.96L13.52 18.37L10.48 18.37L10.21 15.96L8.7 15.33L6.8 16.85L4.65 14.7L6.17 12.8L5.54 11.29L3.13 11.02L3.13 7.98L5.54 7.71L6.17 6.2L4.65 4.3L6.8 2.15L8.7 3.67zM12 6.7a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z"/><path class="run" d="M7.5 14.5V20.5a1.5 1.5 0 0 0 3 0V18.8a.9 .9 0 0 1 1.8 0V22.8a1.7 1.7 0 0 0 3.4 0V14.5z"/>'],
  play: [SMALL, '<path fill-rule="evenodd" d="M4.5 3.9Q4.5 2 6.2 3L16.2 8.8Q18 10 16.2 11.2L6.2 17Q4.5 18 4.5 16.1z"/>'],
  pause: [SMALL, '<path fill-rule="evenodd" d="M4 3h4.4v11.8a2.2 2.2 0 0 1-4.4 0zM11.2 3h4.4v13.3a2.2 2.2 0 0 1-4.4 0z"/>'],
  forth: [SMALL, '<path fill-rule="evenodd" d="M3.5 4.9Q3.5 3.5 4.8 4.2L12 9.1Q13.1 10 12 10.9L4.8 15.8Q3.5 16.5 3.5 15.1zM14 3.5h2.8v12.6a1.4 1.4 0 0 1-2.8 0z"/>'],
  back: [SMALL, '<g transform="matrix(-1 0 0 1 20 0)"><path fill-rule="evenodd" d="M3.5 4.9Q3.5 3.5 4.8 4.2L12 9.1Q13.1 10 12 10.9L4.8 15.8Q3.5 16.5 3.5 15.1zM14 3.5h2.8v12.6a1.4 1.4 0 0 1-2.8 0z"/></g>'],
  right: [SMALL, '<path d="M7.5 4.5 13 10l-5.5 5.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'],
  left: [SMALL, '<path d="M12.5 4.5 7 10l5.5 5.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'],
  panel: [SMALL, '<path fill-rule="evenodd" d="M3 2.5h14A1.5 1.5 0 0 1 18.5 4v12a1.5 1.5 0 0 1-1.5 1.5H3A1.5 1.5 0 0 1 1.5 16V4A1.5 1.5 0 0 1 3 2.5zM8 5v10h8V5z"/>'],
  close: [SMALL, '<path d="M5 5l10 10M15 5 5 15" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>'],
  find: [SMALL, '<path fill-rule="evenodd" d="M8.5 1.8a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM8.5 4.6a3.7 3.7 0 1 1 0 7.4 3.7 3.7 0 0 1 0-7.4z"/><path d="M13.2 13.2 16.7 16.7" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>'],
  filter: [SMALL, '<path d="M2.6 2.8h14.8a1 1 0 0 1 .75 1.65L12.3 11v5.4a2.3 2.3 0 0 1-4.6 0V11L1.85 4.45A1 1 0 0 1 2.6 2.8z"/>'],
  bin: [SMALL, '<path fill-rule="evenodd" d="M7.5 1.5h5a1 1 0 0 1 1 1V3.5H17v2.8H3V3.5h3.5v-1a1 1 0 0 1 1-1zM4.2 7.6h11.6l-.7 9.4a1.5 1.5 0 0 1-1.5 1.4H6.4A1.5 1.5 0 0 1 4.9 17zM7.7 9.8v5.6h1.5V9.8zM10.8 9.8v5.6h1.5V9.8z"/>'],
  undo: [SMALL, '<path d="M7.6 3.6 3.6 7.6l4 4M4.4 7.6h7.8a4.4 4.4 0 0 1 0 8.8H7.6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'],
  page: [SMALL, '<path fill-rule="evenodd" d="M4 1.8h7.5L16.5 6.8V17a1.2 1.2 0 0 1-1.2 1.2H4.7A1.2 1.2 0 0 1 3.5 17V2.3zM6.3 9v1.7h7.4V9zM6.3 12.8v1.7h4.7v-1.7z"/>'],
  click: [SMALL, '<path d="M3.5 2.8 17 10 10.7 11.7 7.8 17.5z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>'],
  rage: [SMALL, '<path d="M8 7.5 18 12.9 13.3 14.2 11.1 18.5z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M7.5 1.7v2.2M2 7.3h2.2M3.2 3l1.7 1.7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'],
  fill: [SMALL, '<path fill-rule="evenodd" d="M2.5 4.5h15a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zM5.5 8.7a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zM10 8.7a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zM14.5 8.7a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z"/>'],
  error: [SMALL, '<g transform="translate(-2 .3)"><path fill-rule="evenodd" d="M12 1a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12.6 1.05 10.3 5.6 13 8.2 9.9 11.6 11.7 15.6 12.4 11.9 15.3 8 12.6 5.4 14.3 1.3z"/></g>'],
  moment: [SMALL, '<path fill-rule="evenodd" d="M4 1.6h2.8v1.2h9.9a.8 .8 0 0 1 .6 1.3L14.9 7.2l2.4 3.1a.8 .8 0 0 1-.6 1.3H6.8v5.4a1.4 1.4 0 0 1-2.8 0z"/>'],
  report: [SMALL, '<path fill-rule="evenodd" d="M2.5 2.5h15a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H8.5V17a1.7 1.7 0 0 1-3.4 0V14H2.5a1 1 0 0 1-1-1V3.5a1 1 0 0 1 1-1zM5 5.8v1.7h10V5.8zM5 9.3V11h6V9.3z"/>'],
} as const;

export type IconName = keyof typeof ICONS;

export const icon = (name: IconName, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 ${ICONS[name][0]}" aria-hidden="true">${ICONS[name][1]}</svg>`;

/** The mark and the name, as in site/logo and on the site. The name is outlined, so its font is not needed. */
export const LOGO = `<svg class="mark" viewBox="9 2 46 68" aria-hidden="true"><path fill-rule="evenodd" d="M15.42 40.94A6 6 0 0 1 17.1 45.1V53.9A3.1 3.1 0 0 0 23.3 53.9V49.5A2.4 2.4 0 0 1 28.1 49.5V66.1A3.9 3.9 0 0 0 35.9 66.1V49.5A2.4 2.4 0 0 1 40.7 49.5V59.9A3.1 3.1 0 0 0 46.9 59.9V45.1A6 6 0 0 1 48.58 40.94A23 23 0 1 0 15.42 40.94ZM22.2 13.8Q22.2 11.2 24.46 12.48L44.32 23.72Q46.58 25 44.32 26.28L24.46 37.52Q22.2 38.8 22.2 36.2Z"/></svg><svg class="word" viewBox="8 -176 870 176" aria-hidden="true"><path d="M8 0V-176H56Q75 -176 83 -167Q92 -157 92 -136V-128Q92 -116 88 -108Q83 -100 74 -98Q86 -95 90 -84Q94 -73 94 -57Q94 -40 91 -27Q88 -14 79 -7Q71 0 56 0ZM42 -110H49Q54 -110 56 -114Q57 -117 57 -123V-140Q57 -149 50 -149H42ZM46 -31Q59 -31 59 -44V-66Q59 -74 57 -78Q55 -82 49 -82H42V-31Q44 -31 46 -31ZM106 0V-176H141V-30H177V0ZM229 2Q208 2 197 -11Q186 -24 186 -48V-132Q186 -154 197 -166Q208 -178 229 -178Q250 -178 262 -166Q273 -154 273 -132V-48Q273 -24 261 -11Q250 2 229 2ZM230 -31Q238 -31 238 -46V-132Q238 -145 230 -145Q221 -145 221 -132V-46Q221 -38 223 -34Q225 -31 230 -31ZM329 2Q308 2 297 -11Q285 -24 285 -48V-132Q285 -154 296 -166Q308 -178 329 -178Q350 -178 361 -166Q372 -154 372 -132V-48Q372 -24 361 -11Q350 2 329 2ZM329 -31Q337 -31 337 -46V-132Q337 -145 329 -145Q320 -145 320 -132V-46Q320 -38 322 -34Q324 -31 329 -31ZM386 0V-176H435Q454 -176 463 -165Q473 -155 473 -135V-52Q473 -27 464 -14Q456 0 434 0ZM422 -31H428Q438 -31 438 -40V-131Q438 -140 435 -143Q433 -145 426 -145H422ZM502 0V-142H482V-176H559V-142H538V0ZM568 0V-176H622Q636 -176 643 -170Q650 -164 652 -153Q654 -142 654 -127Q654 -112 651 -104Q647 -95 637 -92Q645 -90 649 -84Q652 -77 652 -67V0H617V-69Q617 -77 614 -78Q611 -80 604 -80V0ZM604 -111H613Q620 -111 620 -127Q620 -137 618 -140Q617 -143 612 -143H604ZM661 0 678 -176H738L755 0H721L719 -28H698L695 0ZM700 -56H716L708 -146H707ZM764 0V-176H798V0ZM812 0V-176H847V-30H883V0Z"/></svg>`;

const rough = (id: string, grain: string, seed: number, scale: number, room: string) => `<filter id="${id}" ${room}><feTurbulence type="fractalNoise" baseFrequency="${grain}" numOctaves="2" seed="${seed}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/></filter>`;
const STAMP = 'x="-12%" y="-25%" width="124%" height="150%"';

/** The worn edges of ink on paper, the same as at the top of every page of the site. */
export const INK = `<svg class="defs" aria-hidden="true">${rough('plate', '.03', 5, 1.8, 'x="-6%" y="-6%" width="112%" height="112%"')}${rough('ink', '.06 .09', 12, 3.6, STAMP)}${rough('ink-2', '.06 .09', 27, 3.6, STAMP)}</svg>`;
