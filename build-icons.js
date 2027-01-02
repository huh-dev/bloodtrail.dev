// Writes site/icons.svg, the icons of the site, from the installed version of bloodicons: npm run icons
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// The pages have the blood as a symbol of its own, so it can run.
const PAGES = ['start', 'recorder', 'player', 'server', 'privacy'];
const PARTS = ['bars', 'bucket', 'check', 'click', 'code', 'database', 'drop', 'error', 'fill', 'find', 'folder', 'hidden', 'hourglass', 'keys', 'link', 'list', 'moment', 'nobody', 'page', 'person', 'play', 'plus', 'rage', 'record', 'report', 'right', 'send', 'slabs', 'sliders', 'terminal', 'window'];
const LOGOS = ['nextjs', 'express', 'hono', 'svelte', 'astro', 'react', 'javascript', 'html5'];

const sprite = readFileSync(fileURLToPath(import.meta.resolve('bloodicons/sprite.svg')), 'utf8');
const symbol = name => {
  const found = sprite.match(new RegExp(`<symbol id="${name}" .*?</symbol>`))?.[0];
  if (!found) throw new Error(`bloodicons has no "${name}"`);
  return found;
};
const page = name => {
  const [, head, blood, shape] = symbol(name).match(/^(<symbol [^>]*>)(<path fill="var\(--drop,currentColor\)"[^>]*\/>)(.*)<\/symbol>$/) ?? [];
  if (!blood) throw new Error(`the blood of "${name}" is not where it was`);
  return [`${head}${shape}</symbol>`, `${head.replace(`"${name}"`, `"${name}-run"`)}${blood}</symbol>`];
};

writeFileSync(new URL('site/icons.svg', import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg">
  <!-- From bloodicons.com, MIT. Made by build-icons.js: do not edit. -->
  ${PAGES.flatMap(page).join('\n  ')}
  <!-- The parts of a page, and the steps of a visit. -->
  ${PARTS.map(symbol).join('\n  ')}
  <!-- What an app is made with. The names and logos belong to their owners. -->
  ${LOGOS.map(symbol).join('\n  ')}
</svg>
`);
