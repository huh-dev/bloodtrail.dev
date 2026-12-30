// A finger, and a visitor who leaves while a password is being typed.
import { browser, check, eventsOf, finish, listen, server } from './setup.js';

const from = server.sent.bodies.length;
const phone = await browser.newContext({ viewport: { width: 400, height: 700 }, hasTouch: true, isMobile: true });
const tab = await phone.newPage();
listen(tab, 'the page on a phone');
await tab.goto(server.origin + '/shop/kitchen.html', { waitUntil: 'load' });
await tab.waitForTimeout(400);
await tab.tap('#btn');
const devtools = await phone.newCDPSession(tab);
const finger = (type, y) => devtools.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 200, y }] });
await finger('touchStart', 500);
for (let y = 480; y >= 200; y -= 40) { await finger('touchMove', y); await tab.waitForTimeout(60); }
await finger('touchEnd', 200);
await tab.waitForTimeout(700);
await tab.tap('#pass');
await tab.keyboard.type('CANARYLEAVING');
await tab.waitForTimeout(100);
await tab.goto(server.origin + '/other.html');
await tab.waitForTimeout(800);
const sent = server.sent.bodies.slice(from), did = eventsOf(sent).filter(e => e.type === 3).map(e => e.data);
const presses = did.filter(d => d.source === 2).map(d => d.type + (d.pointerType === undefined ? '' : '/' + d.pointerType));
check(presses.includes('7') && presses.includes('9') && presses.includes('2/2'), 'a tap is a finger down, a finger up and a click by a finger', '  ' + presses.join(' '));
check(did.some(d => d.source === 6 && d.positions.length), 'a finger moving is told');
check(did.filter(d => d.source === 5 && d.stars === 13).length === 1, 'a password still being typed is told once when the visitor leaves', '  ' + JSON.stringify(did.filter(d => d.source === 5)));
check(!/CANARY/i.test(sent.join('\n')), 'nothing private in what the phone sent');

await finish('A phone is recorded as it should be.');
