// A tab that is left alone, on a page that keeps changing.
import { browser, check, finish, server } from './setup.js';

const tab = await (await browser.newContext()).newPage();
let from = server.sent.bodies.length;
const since = () => { const bodies = server.sent.bodies.slice(from).map(body => body.split('\n')); from = server.sent.bodies.length; return { visits: new Set(bodies.map(([head]) => JSON.parse(head).visit)), events: bodies.flatMap(([, ...lines]) => lines.map(line => JSON.parse(line))) }; };
const wait = async minutes => { for (let i = 0; i < minutes; i += 5) { await tab.clock.fastForward(300e3); await tab.waitForTimeout(40); } };
await tab.clock.install();
await tab.goto(server.origin + '/shop/kitchen.html');
await tab.evaluate(() => { setInterval(() => { p1.textContent = 'tick ' + Date.now(); }, 1000); });
await tab.waitForTimeout(300);
const first = [...since().visits];
for (let i = 0; i < 4; i++) { await wait(15); await tab.keyboard.press('Shift'); }
await tab.waitForTimeout(100);
const busy = since();
check(busy.visits.size === 1 && busy.visits.has(first[0]) && busy.events.length > 0, 'an hour with only a key now and then is one visit');
await wait(35);
since();
await wait(60);
const alone = since();
check(!alone.visits.size, 'nothing is sent while the visitor is away, though the page keeps changing', '  ' + alone.events.length + ' events');
await tab.mouse.move(100, 100);
await tab.waitForTimeout(100);
await wait(5);
const back = since();
check(back.visits.size === 1 && !back.visits.has(first[0]) && back.events[0]?.type === 4 && back.events[1]?.type === 10, 'when they are back it is a new visit, which begins with a picture', '  ' + back.events.slice(0, 4).map(e => e.type).join(' '));

await finish('Nothing is sent while nobody is there.');
