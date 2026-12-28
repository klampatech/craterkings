// test/browser-flow.mjs — bead 145: menu renders the room browser list.
// Browser list renders (empty-state or rows); create → auto-join → live
// match asserted end-to-end. Strengthening only.
//
// Usage: CK_URL=http://localhost:38xx node test/browser-flow.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v145/', import.meta.url));
mkdirSync(OUT, { recursive: true });

let checks = 0, fails = 0;
const ok = (m) => { checks++; console.log('  ✓ ' + m); };
const bad = (m) => { checks++; fails++; console.log('  ✗ ' + m); };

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

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { document.getElementById('nameInput').value = 'BrowserTester'; });

  await page.click('#btnBrowse');
  await page.waitForSelector('#browser:not(.hidden)', { timeout: 8000 });
  { const n = await page.evaluate(() => document.getElementById('roomList').children.length);
    if (n > 0) ok(`browser renders the room list (${n} row/empty-state)`);
    else bad('roomList rendered empty');
  }
  await page.screenshot({ path: OUT + '00-browser.png' });
  await page.click('#btnBackFromBrowser');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });

  await page.click('#btnCreate');
  await page.waitForSelector('#createRoom:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { document.getElementById('crName').value = 'SoakRoom'; });
  await page.click('#btnDoCreate');
  // creator auto-joins → room screen
  await page.waitForSelector('#room:not(.hidden)', { timeout: 10000 });
  ok('create → auto-join lands on the room screen');

  await page.click('.tc-action');
  await page.waitForSelector('#select:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { [...document.querySelectorAll('.char-card')].find((c) => c.textContent.includes('Marlo')).click(); });
  await page.click('#btnPickChar');
  await page.waitForSelector('#loadout:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { [...document.querySelectorAll('.pool-item')].filter((b) => !b.classList.contains('disabled')).slice(0, 6).forEach((b) => b.click()); });
  await page.click('#btnSubmitLoadout');
  await page.waitForSelector('#game:not(.hidden)', { timeout: 15000 });
  ok('submit → live #game');

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} catch (e) {
  bad(`FLOW FAILURE: ${e.message}`);
  try { await page.screenshot({ path: OUT + 'flowfail.png' }); } catch {}
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ BROWSER-FLOW: ${checks - fails}/${checks} checks passed` : `\n✅ BROWSER-FLOW: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);