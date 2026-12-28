// test/custom-rule.mjs — bead 142: 'Custom' item rule renders all-allowed.
// itemAllowed only special-cases noteleport/noult, so custom == all.
// Asserts: with 'Custom' selected on the create panel, the practice loadout
// renders every pool item enabled. Strengthening only.
//
// Usage: CK_URL=http://localhost:38xx node test/custom-rule.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v142/', import.meta.url));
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
  await page.evaluate(() => { document.getElementById('nameInput').value = 'CustomTester'; });
  await page.click('#btnCreate');
  await page.click('.item-toggle[data-items="custom"]');
  { const sel = await page.evaluate(() => [...document.querySelectorAll('.item-toggle')].filter((b) => b.classList.contains('sel')).map((b) => b.dataset.items));
    if (sel.length === 1 && sel[0] === 'custom') ok('create panel: .sel on "Custom"');
    else bad(`create panel sel: ${JSON.stringify(sel)}`);
  }
  await page.click('#btnBackFromCreate');
  await page.click('#btnPractice');
  await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });
  await page.click('.tc-action');
  await page.waitForSelector('#select:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { [...document.querySelectorAll('.char-card')].find((c) => c.textContent.includes('Marlo')).click(); });
  await page.click('#btnPickChar');
  await page.waitForSelector('#loadout:not(.hidden)', { timeout: 8000 });
  { const p = await page.evaluate(() => [...document.querySelectorAll('.pool-item')].map((b) => b.classList.contains('disabled')));
    if (p.length > 0 && p.every((d) => !d)) ok(`custom rule: all ${p.length} pool items enabled (custom == all)`);
    else bad(`custom rule disabled set: ${JSON.stringify(p.filter(Boolean).length)} of ${p.length}`);
  }
  await page.screenshot({ path: OUT + '00-custom-rule.png' });
  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} catch (e) {
  bad(`FLOW FAILURE: ${e.message}`);
  try { await page.screenshot({ path: OUT + 'flowfail.png' }); } catch {}
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ CUSTOM-RULE: ${checks - fails}/${checks} checks passed` : `\n✅ CUSTOM-RULE: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);