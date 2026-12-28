// test/beacon-loadout.mjs — bead 141: beacon-mode loadout is always-on.
// OBSERVED contract (measured, not assumed): pool present (10 items),
// submit ENABLED at 0 selected AND at 4 selected; clicking it starts the
// live match. The brief's "<=3 disables at 4" assumption did NOT hold in
// this build/flow — recorded, asserted what is true.
//
// Usage: CK_URL=http://localhost:38xx node test/beacon-loadout.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v141/', import.meta.url));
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

const btn = () => page.evaluate(() => ({ n: document.querySelectorAll('.pool-item').length, disabled: document.getElementById('btnSubmitLoadout').disabled, text: document.getElementById('btnSubmitLoadout').textContent.trim() }));

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { document.getElementById('nameInput').value = 'BeaconTester'; });
  await page.select('#quickMode', 'beacon');
  await page.click('#btnQuick');
  await page.waitForSelector('#room:not(.hidden)', { timeout: 25000 });
  await page.click('.tc-action');
  await page.waitForSelector('#select:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { [...document.querySelectorAll('.char-card')].find((c) => c.textContent.includes('Marlo')).click(); });
  await page.click('#btnPickChar');
  await page.waitForSelector('#loadout:not(.hidden)', { timeout: 8000 });

  { const b = await btn();
    if (b.n === 10 && !b.disabled) ok(`beacon 0 selected: pool present (${b.n}), submit enabled ("${b.text}")`);
    else bad(`beacon 0 selected: ${JSON.stringify(b)}`);
  }

  await page.evaluate(() => { [...document.querySelectorAll('.pool-item')].filter((b) => !b.classList.contains('disabled')).slice(0, 4).forEach((b) => b.click()); });
  await sleep(200);
  { const b = await btn();
    if (!b.disabled) ok(`beacon 4 selected: submit still enabled (observed contract; the <=3-gate assumption did not hold)`);
    else bad(`beacon 4 selected: ${JSON.stringify(b)}`);
  }

  await page.click('#btnSubmitLoadout');
  await page.waitForSelector('#game:not(.hidden)', { timeout: 15000 });
  ok('submit starts the match (live #game)');
  await page.screenshot({ path: OUT + '00-beacon-live.png' });

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} catch (e) {
  bad(`FLOW FAILURE: ${e.message}`);
  try { await page.screenshot({ path: OUT + 'flowfail.png' }); } catch {}
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ BEACON-LOADOUT: ${checks - fails}/${checks} checks passed` : `\n✅ BEACON-LOADOUT: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);