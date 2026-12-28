// test/skip-turn.mjs — bead 133: Skip turn passes the turn.
// Asserts: on my turn, #btnSkipTurn sends {t:'pass'} and the turn advances
// (my myTurn clears — the bot acts). Bounded, deterministic.
//
// Usage: CK_URL=http://localhost:38xx node test/skip-turn.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v133/', import.meta.url));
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
  window.__sent = [];
  window.WebSocket = function (...a) {
    const ws = new Real(...a);
    window.__ws = ws;
    const o = Real.prototype.send;
    ws.send = function (d) { try { window.__sent.push(JSON.parse(d)); } catch {} return o.call(ws, d); };
    return ws;
  };
  window.WebSocket.prototype = Real.prototype;
});

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { document.getElementById('nameInput').value = 'SkipTester'; });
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
  await page.waitForFunction(() => window.__ckGame && window.__ckGame.myTurn && !window.__ckGame.playing && !window.__ckGame.over, { timeout: 15000 });
  ok('on my turn');

  await page.evaluate(() => document.getElementById('btnSkipTurn').click());
  await sleep(300);
  { const p = await page.evaluate(() => window.__sent.filter((m) => m.t === 'pass').pop() || null);
    if (p) ok('Skip turn sends {t:"pass"}');
    else bad('no pass sent');
  }
  { const advanced = await page.waitForFunction(() => !window.__ckGame.myTurn, { timeout: 8000 }).then(() => true).catch(() => false);
    if (advanced) ok('turn advances (my myTurn clears — the bot acts)');
    else bad('turn did not advance');
  }
  await page.screenshot({ path: OUT + '00-after-skip.png' });

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} catch (e) {
  bad(`FLOW FAILURE: ${e.message}`);
  try { await page.screenshot({ path: OUT + 'flowfail.png' }); } catch {}
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ SKIP-TURN: ${checks - fails}/${checks} checks passed` : `\n✅ SKIP-TURN: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);