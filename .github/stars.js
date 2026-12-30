// Writes the number of stars on GitHub into the tag in the header of every page of the site: node .github/stars.js
// stars.yml runs it every day. The page never asks GitHub itself, since that would send it every visitor's address.
import { globSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const repo = process.env.GITHUB_REPOSITORY || 'huh-dev/bloodtrail.dev', token = process.env.GITHUB_TOKEN;
const answer = await fetch(`https://api.github.com/repos/${repo}`, { headers: token ? { authorization: `Bearer ${token}` } : {} });
if (!answer.ok) throw new Error(`GitHub answered ${answer.status} for ${repo}`);
const { stargazers_count: stars } = await answer.json();
if (!Number.isInteger(stars)) throw new Error('GitHub gave no number of stars');

// 950, 1.2k, 13k: the tag is narrow. Rounded down, so it never says more than there are.
const short = stars < 1000 ? `${stars}` : stars < 10_000 ? `${Math.floor(stars / 100) / 10}k` : `${Math.floor(stars / 1000)}k`;
const label = `Star bloodtrail on GitHub, ${short} ${stars === 1 ? 'star' : 'stars'} so far`;

const site = fileURLToPath(new URL('../site/', import.meta.url));
for (const page of globSync('**/*.html', { cwd: site })) {
  const text = readFileSync(site + page, 'utf8');
  if (text.includes('http-equiv="refresh"')) continue; // An old address.
  const tag = /(<a class="tag"[^>]* aria-label=")[^"]*(">.*?<span>)[^<]*(<\/span><\/a>)/;
  if (!tag.test(text)) throw new Error(`${page} has no tag with a number`);
  const now = text.replace(tag, (_, start, middle, end) => start + label + middle + short + end);
  if (now !== text) writeFileSync(site + page, now);
}
console.log(label);
