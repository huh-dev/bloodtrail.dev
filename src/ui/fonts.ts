/**
 * Gives the page the two typefaces of the player and the dashboard, unless `--bloodtrail-font` is set around them.
 * A shadow root cannot have fonts of its own, so they go to the page, under names nothing else uses.
 */
let given: Promise<unknown> | undefined;

export function useFonts(box: HTMLElement) {
  if (given || getComputedStyle(box).getPropertyValue('--bloodtrail-font').trim()) return;
  // From memory and not from an address, so a content security policy has nothing to refuse.
  given = import('./font-data.ts').then(({ TEXT, HEAD, BOLD }) => {
    for (const [name, data, weight] of [['Bloodtrail Text', TEXT, '400'], ['Bloodtrail Text', BOLD, '700'], ['Bloodtrail Head', HEAD, '500']] as const) {
      document.fonts.add(new FontFace(name, Uint8Array.from(atob(data), c => c.charCodeAt(0)), { weight }));
    }
  }).catch(() => { given = undefined; });
}
