// test/stamina-hud.mjs — bead 136: stamina HUD drains on move, resets per turn.
// Asserts: at my turn start the bar is full; a move drains it by one step;
// after the turn cycles (skip → bot acts → my turn again) it is full again.
//
// Usage: CK_URL=http://localhost:38xx node test/stamina-hud.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v136/', import.meta.url));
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

const width = () => page.evaluate(() => parseFloat(document.getElementById('staminaFill').style.width));

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { document.getElementById('nameInput').value = 'StamTester'; });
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
  const w0ok = await page.waitForFunction(() => parseFloat(document.getElementById('staminaFill').style.width) === 100, { timeout: 10000 }).then(() => true).catch(() => false);
  if (w0ok) ok('turn start: stamina bar full (100%)');
  else bad('turn start bar never read 100');

  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'd' }))); // move right — costs one stamina step
  const drained = await page.waitForFunction(() => parseFloat(document.getElementById('staminaFill').style.width) < 100, { timeout: 5000 }).then(() => true).catch(() => false);
  if (drained) ok('move drains the bar (< 100%)');
  else bad('bar never drained');
  await page.screenshot({ path: OUT + '00-drained.png' });

  // cycle the turn: skip → bot acts → my turn again → bar full again
  await page.evaluate(() => document.getElementById('btnSkipTurn').click());
  await page.waitForFunction(() => !window.__ckGame.myTurn, { timeout: 8000 });
  await page.waitForFunction(() => window.__ckGame.myTurn, { timeout: 20000 });
  const w2ok = await page.waitForFunction(() => parseFloat(document.getElementById('staminaFill').style.width) === 100, { timeout: 15000 }).then(() => true).catch(() => false);
  if (w2ok) ok('next turn: stamina bar full again (per-turn reset)');
  else bad('next turn bar never read 100');

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} catch (e) {
  bad(`FLOW FAILURE: ${e.message}`);
  try { await page.screenshot({ path: OUT + 'flowfail.png' }); } catch {}
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ STAMINA-HUD: ${checks - fails}/${checks} checks passed` : `\n✅ STAMINA-HUD: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);