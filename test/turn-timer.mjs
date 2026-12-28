// test/turn-timer.mjs — bead 132: in-match turn timer countdown.
// Asserts: on your turn #timerBox shows the server turnTime (TURN_TIME=20)
// and ticks down, goes .urgent at <=5, and the server auto-fires on expiry
// (the replay plays) — the safety net that keeps a match from wedging.
//
// Usage: CK_URL=http://localhost:38xx node test/turn-timer.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v132/', import.meta.url));
mkdirSync(OUT, { recursive: true });

let checks = 0, fails = 0;
const ok = (m) => { checks++; console.log('  ✓ ' + m); };
const bad = (m) => { checks++; fails++; console.log('  ✗ ' + m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const pageErrors = [];
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1600,900'],
  defaultViewport: { width: 1600, height: 900 },
});
const page = await browser.newPage();
page.on('console', (m) => { if (m.type() === 'error') pageErrors.push(m.text()); });
page.on('pageerror', (e) => pageErrors.push(String(e)));

const read = () => page.evaluate(() => {
  const tb = document.getElementById('timerBox');
  return { text: tb.textContent, urgent: tb.classList.contains('urgent'), playing: window.__ckGame && window.__ckGame.playing };
});

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { document.getElementById('nameInput').value = 'TimerTester'; });
  await page.select('#quickSize', '1');
  await page.click('#btnPractice');
  await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });
  await page.click('.tc-action');
  await page.waitForSelector('#select:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { [...document.querySelectorAll('.char-card')].find((c) => c.textContent.includes('Marlo')).click(); });
  await page.click('#btnPickChar');
  await page.waitForSelector('#loadout:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { [...document.querySelectorAll('.pool-item')].filter((b) => !b.classList.contains('disabled')).slice(0, 6).forEach((b) => b.click()); });
  await page.click('#btnSubmitLoadout');
  await page.waitForSelector('#game:not(.hidden)', { timeout: 15000 });
  await page.waitForFunction(() => window.__ckGame && window.__ckGame.myTurn, { timeout: 15000 });
  ok('on my turn');

  const t0 = await read();
  if (t0.text === '20') ok(`countdown shows the server turnTime (20)`);
  else bad(`first read: "${t0.text}"`);
  // tick: bounded wait for the display to move (frames starve under load)
  const ticked = await page.waitForFunction(() => document.getElementById('timerBox').textContent !== '20', { timeout: 15000 }).then(() => true).catch(() => false);
  const t1 = await read();
  if (ticked) ok(`countdown ticks down (20 -> ${t1.text})`);
  else bad(`countdown static: ${t0.text} -> ${t1.text}`);

  // wait for <=5 (urgent) — bounded 30s (frames starve under load)
  let t5 = null;
  for (let i = 0; i < 60 && !t5; i++) { const r = await read(); if (parseInt(r.text, 10) <= 5) t5 = r; else await sleep(500); }
  if (t5 && t5.urgent) ok(`countdown goes .urgent at <=5 ("${t5.text}")`);
  else bad(`urgent state: ${JSON.stringify(t5)}`);
  await page.screenshot({ path: OUT + '00-urgent.png' });

  // auto-fire on expiry: the server fires at 0 and the replay plays
  let sawPlay = false;
  for (let i = 0; i < 60 && !sawPlay; i++) { const r = await read(); if (r.playing) sawPlay = true; else await sleep(500); }
  if (sawPlay) ok('server auto-fired on expiry (replay plays)');
  else bad('no auto-fire replay observed within 30s');

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} catch (e) {
  bad(`FLOW FAILURE: ${e.message}`);
  try { await page.screenshot({ path: OUT + 'flowfail.png' }); } catch {}
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ TURN-TIMER: ${checks - fails}/${checks} checks passed` : `\n✅ TURN-TIMER: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);