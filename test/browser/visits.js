// What counts as one visit, errors and rage clicks.
import { browser, check, finish, server } from './setup.js';

const from = server.sent.bodies.length, visits = () => new Set(server.sent.bodies.slice(from).map(body => JSON.parse(body.split('\n')[0]).visit)).size;
const tab = await (await browser.newContext()).newPage(), kitchen = server.origin + '/shop/kitchen.html';
await tab.goto(kitchen);
await tab.waitForTimeout(300);
await tab.reload();
await tab.waitForTimeout(300);
check(visits() === 1, 'the next page in a tab is the same visit');
// A tab opened by script gets a copy of what the first one keeps, as a duplicated tab does.
const [copy] = await Promise.all([tab.context().waitForEvent('page'), tab.evaluate(() => { window.open(location.href); })]);
await copy.waitForTimeout(500);
check(visits() === 2, 'a copied tab is a visit of its own');
const asked = () => copy.evaluate(() => !!document.querySelector('bloodtrail-ask'));
await copy.click('#text', { clickCount: 3 });
await copy.waitForTimeout(700);
check(!await asked(), 'selecting the text in a field is not a rage click');
await copy.click('#btn', { clickCount: 3 });
await copy.waitForTimeout(700);
check(await asked(), 'three clicks on a button are');
const before = server.sent.bodies.length;
await copy.evaluate(() => { let n = 0; const timer = setInterval(() => { if (++n === 100) clearInterval(timer); throw new Error('again'); }, 10); });
await copy.waitForTimeout(5500);
const after = server.sent.bodies.slice(before), errors = after.flatMap(body => JSON.parse(body.split('\n')[0]).steps).filter(s => s.kind === 'error').length;
check(errors === 100 && after.length < 10, 'a page that keeps breaking tells of every error in a few requests', '  ' + errors + ' errors in ' + after.length);

await finish('Visits are told apart.');
