// test/quick-match.mjs — bead 134: quick-match flow reaches a live match.
// Server: 'quick' queues, backfills bots after 15 s, creates the room and
// starts 800 ms later. Asserts: 'queued' ack, then a live #game frame with
// the turn HUD inside the bounded wait; no page errors.
//
// Usage: CK_URL=http://localhost:38xx node test/quick-match.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v134/', import.meta.url));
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
await page.evaluateOnNewDocument(() => {
  const Real = window.WebSocket;
  window.__recv = [];
  window.WebSocket = function (...a) {
    const ws = new Real(...a);
    window.__ws = ws;
    ws.addEventListener('message', (ev) => { try { window.__recv.push(JSON.parse(ev.data)); } catch {} });
    return ws;
  };
  window.WebSocket.prototype = Real.prototype;
});

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { document.getElementById('nameInput').value = 'QuickTester'; });

  await page.click('#btnQuick');
  await sleep(400);
  { const q = await page.evaluate(() => window.__recv.filter((m) => m.t === 'queued').pop() || null);
    if (q && q.count >= 1) ok(`queued ack received (key=${q.key}, count=${q.count})`);
    else bad(`queued ack: ${JSON.stringify(q)}`);
  }

  // queue backfills bots after 15 s, room then select/loadout as usual
  await page.waitForSelector('#room:not(.hidden)', { timeout: 25000 });
  ok('queued → room (bots backfilled)');
  await page.click('.tc-action');
  await page.waitForSelector('#select:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { [...document.querySelectorAll('.char-card')].find((c) => c.textContent.includes('Marlo')).click(); });
  await page.click('#btnPickChar');
  await page.waitForSelector('#loadout:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { [...document.querySelectorAll('.pool-item')].filter((b) => !b.classList.contains('disabled')).slice(0, 6).forEach((b) => b.click()); });
  await page.click('#btnSubmitLoadout');
  await page.waitForSelector('#game:not(.hidden)', { timeout: 15000 });
  ok('quick match reaches a live #game frame');
  { const t = await page.evaluate(() => document.getElementById('game').textContent.includes('Round'));
    if (t) ok('live frame shows the round HUD');
    else bad('live frame missing round HUD');
  }
  await page.screenshot({ path: OUT + '00-quick-live.png' });

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} catch (e) {
  bad(`FLOW FAILURE: ${e.message}`);
  try { await page.screenshot({ path: OUT + 'flowfail.png' }); } catch {}
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ QUICK-MATCH: ${checks - fails}/${checks} checks passed` : `\n✅ QUICK-MATCH: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);