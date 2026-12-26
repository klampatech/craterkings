// test/timer-autofire.mjs — bead 94: browser proof of the turn-timer
// auto-advance. Solo BEACON room, NO input: when the server's turn timer
// hits zero it fires and advances on its own — a second yourTurn arrives,
// the timer box resets to TURN_TIME and the bar is live again.
//
// Usage: CK_URL=http://localhost:38xx CK_WEATHER_TEST=1 node test/timer-autofire.mjs
import puppeteer from 'puppeteer-core';
import { TURN_TIME } from '../shared/data.js';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v94/', import.meta.url));
mkdirSync(OUT, { recursive: true });

let checks = 0, fails = 0;
const ok = (m) => { checks++; console.log('  ✓ ' + m); };
const bad = (m) => { checks++; fails++; console.log('  ✗ ' + m); };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const pageErrors = [];
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1600,900'],
  defaultViewport: { width: 1600, height: 900 },
});
const page = await browser.newPage();
page.on('console', m => { if (m.type() === 'error') pageErrors.push(m.text()); });
page.on('pageerror', e => pageErrors.push(String(e)));

await page.evaluateOnNewDocument(() => {
  const Real = window.WebSocket;
  window.__msgs = [];
  window.WebSocket = function (...a) {
    const ws = new Real(...a);
    window.__ws = ws;
    ws.addEventListener('message', (e) => { try { window.__msgs.push(JSON.parse(e.data)); } catch {} });
    return ws;
  };
  window.WebSocket.prototype = Real.prototype;
});

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  await page.waitForFunction(() => window.__ws && window.__ws.readyState === 1, { timeout: 10000 });
  const send = (m) => page.evaluate((mm) => window.__ws.send(JSON.stringify(mm)), m);

  await send({ t: 'setName', name: 'AutoFire' });
  await send({ t: 'createRoom', room: { name: 'autofire', mode: 'beacon', size: 1, lives: 99, botLevel: 'veteran', world: 'cinder' } });
  await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });
  await send({ t: 'select', char: 'marlo', loadout: ['lobber', 'proxMine', 'fuseStick'] });
  await send({ t: 'startMatch' });
  await page.waitForSelector('#game:not(.hidden)', { timeout: 10000 });
  await page.waitForFunction(() => window.__msgs.some(m => m.t === 'yourTurn'), { timeout: 10000 });
  await sleep(300);

  console.log('\n--- turn timer auto-advance (solo beacon, no input) ---');

  // NO INPUT: the server's timer fires and advances on its own
  await sleep((TURN_TIME + 3) * 1000);
  const s = await page.evaluate(() => ({
    turns: window.__msgs.filter(m => m.t === 'yourTurn').length,
    timer: document.getElementById('timerBox').textContent,
    barLive: [...document.querySelectorAll('#weaponBar .wbtn')].some(b => !b.disabled),
    banner: document.getElementById('turnBanner').textContent,
  }));
  if (s.turns >= 2 && +s.timer <= TURN_TIME && +s.timer >= TURN_TIME - 4 && s.barLive && /^YOUR TURN/.test(s.banner))
    ok(`no input → server auto-advanced: ${s.turns} yourTurns, timer reset to ${s.timer}, bar live ("${s.banner.split(' —')[0]}")`);
  else bad(`auto-advance: ${JSON.stringify(s)}`);
  await page.screenshot({ path: OUT + '00-autofire.png' });

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ TIMER-AUTOFIRE: ${checks - fails}/${checks} checks passed` : `\n✅ TIMER-AUTOFIRE: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);