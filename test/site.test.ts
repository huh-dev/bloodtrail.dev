import assert from 'node:assert/strict';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

// The site has no build step, so nothing else would notice a link that leads nowhere.
const site = fileURLToPath(new URL('../site', import.meta.url));

test('every link and file on the site exists', () => {
  const pages = globSync('**/*.html', { cwd: site });
  assert.ok(pages.length > 1);
  const broken: string[] = [];
  for (const page of pages) {
    for (const [, link = ''] of readFileSync(join(site, page), 'utf8').matchAll(/\s(?:href|src)="([^"]*)"/g)) {
      if (/^(https?|data):/.test(link)) continue;
      const [path = '', id] = link.split('#');
      let file = path ? resolve(site, dirname(page), path) : join(site, page);
      if (path.endsWith('/')) file = join(file, 'index.html');
      if (!existsSync(file) || (id && !readFileSync(file, 'utf8').includes(` id="${id}"`))) broken.push(`${page}: ${link}`);
    }
  }
  assert.deepEqual(broken, []);
});

test('the line beside the docs has every chapter and part, in order', () => {
  const text = readFileSync(join(site, 'docs/index.html'), 'utf8'), line = text.match(/<nav class="side"[^]*?<\/nav>/)?.[0] ?? '';
  const ids = (part: string, find: RegExp) => [...part.matchAll(find)].map(found => found[1]);
  const titles = ids(text, /<h[23] id="([^"]+)"/g);
  assert.ok(titles.length > 4);
  assert.deepEqual(ids(line, /<a (?:class="past" )?href="#([^"]+)"/g), titles);
});

test('every page has the same number of stars in its header', () => {
  const tags = globSync('**/*.html', { cwd: site }).map(page => readFileSync(join(site, page), 'utf8'))
    .map(text => /<a class="tag"[^>]* aria-label="[^"]*, ([\d.]+k?) stars? so far">.*?<span>\1<\/span><\/a>/.exec(text)?.[1]);
  assert.ok(tags[0]);
  assert.deepEqual([...new Set(tags)], [tags[0]]);
});

test('no page has the same id twice', () => {
  for (const page of globSync('**/*.html', { cwd: site })) {
    const ids = [...readFileSync(join(site, page), 'utf8').matchAll(/\sid="([^"]+)"/g)].map(found => found[1]);
    assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), [], page);
  }
});

test('the picture at the top and the name at the foot show the same visit', () => {
  const top = readFileSync(join(site, 'break.js'), 'utf8'), foot = readFileSync(join(site, 'bleed.js'), 'utf8');
  const end = (text: string) => /const END = (\d+)/.exec(text)?.[1];
  assert.ok(end(top));
  assert.equal(end(foot), end(top));
  // The blood runs at the clicks on the button that does not work.
  const clicks = [...top.matchAll(/\[([\d.]+), '(?:kept clicking|clicked) Pay now'/g)].map(found => found[1]);
  const breaks = [...(/const BREAKS = (.*);/.exec(foot)?.[1] ?? '').matchAll(/\[([\d.]+),/g)].map(found => found[1]);
  assert.ok(clicks.length);
  assert.deepEqual(breaks, clicks);
});

test('every page has what the fade between the pages needs in its head', () => {
  for (const page of globSync('**/*.html', { cwd: site })) {
    const text = readFileSync(join(site, page), 'utf8');
    assert.match(text, /<style>@view-transition \{ navigation: auto; \}<\/style>\n<link rel="expect" href="#main" blocking="render">/, page);
  }
});

test('the sitemap has every page, by the address the page gives as its own', () => {
  const listed = [...readFileSync(join(site, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(found => found[1]);
  const own = globSync('**/*.html', { cwd: site }).map(page => /<link rel="canonical" href="([^"]+)">/.exec(readFileSync(join(site, page), 'utf8'))?.[1]);
  assert.deepEqual(listed.sort(), own.sort());
});
