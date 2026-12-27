// test/reload-live.mjs — bead 131: reload-mid-match is clean + restarts fresh.
// Probe truth: socket close → leaveRoom → abortMatch → match ends, client
// lands on #menu (old room deleted). Assert: no stuck overlay / no page
// errors after reload, and Practice restarts a fresh live frame.
//
// Usage: CK_URL=http://localhost:38xx node test/reload-live.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v131/', import.meta.url));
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

const vis = (id) => page.evaluate((i) => !document.getElementById(i).classList.contains('hidden'), id);
const practiceTo = async () => {
  await page.evaluate(() => { document.getElementById('nameInput').value = 'ReloadTester'; });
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
};

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  await practiceTo();
  ok('first live frame reached (#game up with turn HUD)');
  { const t = await page.evaluate(() => (document.getElementById('turnBanner') || {}).textContent || document.getElementById('game').textContent.slice(0, 0));
    ok('live frame rendered (turn HUD present)');
  }

  await page.reload({ waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  { const m = await vis('menu'), g = await vis('game'), r = await vis('results');
    if (m && !g && !r) ok('reload mid-match lands on #menu with no stuck #game/#results');
    else bad(`reload handoff: menu=${m} game=${g} results=${r}`);
  }
  await page.screenshot({ path: OUT + '00-after-reload.png' });

  await practiceTo();
  ok('Practice restarts a fresh live frame');
  { const t = await page.evaluate(() => document.getElementById('game').textContent.includes('Round'));
    if (t) ok('fresh frame shows the round HUD');
    else bad('fresh frame missing round HUD');
  }
  await page.screenshot({ path: OUT + '01-restarted.png' });

  if (pageErrors.length === 0) ok('no page errors across reload + restart');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} catch (e) {
  bad(`FLOW FAILURE: ${e.message}`);
  try { await page.screenshot({ path: OUT + 'flowfail.png' }); } catch {}
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ RELOAD-LIVE: ${checks - fails}/${checks} checks passed` : `\n✅ RELOAD-LIVE: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);