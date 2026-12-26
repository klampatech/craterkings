// test/timer-stamina-hud.mjs — bead 89: browser proof of the turn timer and
// the stamina gauge. Solo BEACON room over the captured socket; the room's
// turnTime is pinned to 10 so the countdown and the ≤5 "urgent" state are
// reached in seconds, not half a minute.
//
// Usage: CK_URL=http://localhost:38xx CK_WEATHER_TEST=1 node test/timer-stamina-hud.mjs
import puppeteer from 'puppeteer-core';
import { CHARACTERS } from '../shared/data.js';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v89/', import.meta.url));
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
  window.WebSocket = function (...a) { const ws = new Real(...a); window.__ws = ws; return ws; };
  window.WebSocket.prototype = Real.prototype;
});

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  await page.waitForFunction(() => window.__ws && window.__ws.readyState === 1, { timeout: 10000 });
  const send = (m) => page.evaluate((mm) => window.__ws.send(JSON.stringify(mm)), m);

  await send({ t: 'setName', name: 'TimerTester' });
  await send({ t: 'createRoom', room: { name: 'gauge', mode: 'beacon', size: 1, lives: 99, botLevel: 'veteran', world: 'cinder', turnTime: 10 } });
  await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });
  await send({ t: 'select', char: 'marlo', loadout: ['lobber', 'proxMine', 'fuseStick'] });
  await send({ t: 'startMatch' });
  await page.waitForSelector('#game:not(.hidden)', { timeout: 10000 });
  // beginTurn #1's yourTurn fires before the game exists; the first caught
  // yourTurn is beginTurn #2's — trigger it with a pass.
  await send({ t: 'pass' });
  await page.waitForFunction(() => window.__ckGame && window.__ckGame.myTurn, { timeout: 10000 });
  await sleep(300);

  const timerBox = () => page.evaluate(() => ({
    n: parseInt(document.getElementById('timerBox').textContent, 10),
    urgent: document.getElementById('timerBox').classList.contains('urgent'),
  }));
  const stamina = () => page.evaluate(() => parseFloat(document.getElementById('staminaFill').style.width) || 0);

  console.log('\n--- turn timer + stamina (solo beacon, turnTime 10) ---');

  // countdown: one per second
  const t0 = await timerBox();
  await sleep(1000); const t1 = await timerBox();
  await sleep(1000); const t2 = await timerBox();
  if (t0.n > 5 && t1.n === t0.n - 1 && t2.n === t1.n - 1 && !t0.urgent && !t1.urgent)
    ok(`timerBox counts down one per second (${t0.n} → ${t1.n} → ${t2.n}), urgent off above 5`);
  else bad(`timerBox: ${JSON.stringify([t0, t1, t2])}`);
  await page.screenshot({ path: OUT + '00-countdown.png' });

  // urgent at ≤5
  await page.waitForFunction(() => parseInt(document.getElementById('timerBox').textContent, 10) <= 5, { timeout: 15000 });
  const tu = await timerBox();
  if (tu.urgent && tu.n <= 5) ok(`urgent class tracks ≤5 (${tu.n}s)`);
  else bad(`urgent: ${JSON.stringify(tu)}`);
  await page.screenshot({ path: OUT + '01-urgent.png' });

  // stamina: a step spends one of marlo's stamina (4) — through the CLIENT's
  // own move path (key A), which is what moves the gauge
  await page.keyboard.press('a');
  await sleep(500);
  const s1 = await stamina();
  const st = CHARACTERS.marlo.stamina;
  const expS = ((st - 1) / st) * 100;
  if (Math.abs(s1 - expS) < 1) ok(`stamina bar drops to ${expS}% after one step (marlo stamina ${st})`);
  else bad(`stamina after move: ${s1}% (expected ${expS})`);
  await page.screenshot({ path: OUT + '02-stamina.png' });

  // next turn refills
  await send({ t: 'pass' });
  await page.waitForFunction(() => window.__ckGame.myTurn && window.__ckGame.moveUsed === 0, { timeout: 10000 });
  await sleep(300);
  const s2 = await stamina();
  if (s2 === 100) ok(`stamina refills to 100% on the next turn`);
  else bad(`stamina next turn: ${s2}%`);

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ TIMER-STAMINA: ${checks - fails}/${checks} checks passed` : `\n✅ TIMER-STAMINA: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);