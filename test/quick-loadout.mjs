// test/quick-loadout.mjs — bead 140: quick-mode loadout is always-on.
// renderPool's quick branch: no pool (crate rush), submit labeled
// "To battle!" and enabled at 0 selected; clicking it starts the match.
//
// Usage: CK_URL=http://localhost:38xx node test/quick-loadout.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v140/', import.meta.url));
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

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { document.getElementById('nameInput').value = 'QuickLoadTester'; });
  await page.select('#quickMode', 'quick'); // Crate Rush: the always-on loadout branch
  await page.click('#btnQuick');
  await page.waitForSelector('#room:not(.hidden)', { timeout: 25000 });
  await page.click('.tc-action');
  await page.waitForSelector('#select:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { [...document.querySelectorAll('.char-card')].find((c) => c.textContent.includes('Marlo')).click(); });
  await page.click('#btnPickChar');
  await page.waitForSelector('#loadout:not(.hidden)', { timeout: 8000 });

  { const b = await page.evaluate(() => ({ n: document.querySelectorAll('.pool-item').length, disabled: document.getElementById('btnSubmitLoadout').disabled, text: document.getElementById('btnSubmitLoadout').textContent.trim() }));
    if (b.n === 0 && !b.disabled && /To battle/.test(b.text)) ok(`quick loadout: no pool, submit always-on ("${b.text}")`);
    else bad(`quick loadout: ${JSON.stringify(b)}`);
  }
  await page.screenshot({ path: OUT + '00-quick-loadout.png' });

  await page.click('#btnSubmitLoadout');
  await page.waitForSelector('#game:not(.hidden)', { timeout: 15000 });
  ok('submit starts the match (live #game)');

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} catch (e) {
  bad(`FLOW FAILURE: ${e.message}`);
  try { await page.screenshot({ path: OUT + 'flowfail.png' }); } catch {}
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ QUICK-LOADOUT: ${checks - fails}/${checks} checks passed` : `\n✅ QUICK-LOADOUT: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);