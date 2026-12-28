// test/reduce-motion.mjs — bead 153: reduceMotion toggle persists across reload.
// Check #setReduceMotion → Save → reload → body.reduce-motion + checkbox checked.
//
// Usage: CK_URL=http://localhost:38xx node test/reduce-motion.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v153/', import.meta.url));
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
  await page.click('#btnSettingsOpen');
  await page.waitForSelector('#settings:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { document.getElementById('setReduceMotion').checked = true; });
  await page.click('#btnSettingsSave');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  { const b = await page.evaluate(() => document.body.classList.contains('reduce-motion'));
    if (b) ok('reduce-motion applied on save (body class)');
    else bad('body missing reduce-motion after save');
  }

  await page.reload({ waitUntil: 'networkidle0' });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  await page.click('#btnSettingsOpen');
  await page.waitForSelector('#settings:not(.hidden)', { timeout: 8000 });
  { const s = await page.evaluate(() => ({ checked: document.getElementById('setReduceMotion').checked, body: document.body.classList.contains('reduce-motion') }));
    if (s.checked && s.body) ok('reduce-motion survives reload (checkbox + body class)');
    else bad(`after reload: ${JSON.stringify(s)}`);
  }
  await page.screenshot({ path: OUT + '00-reduce-motion.png' });
  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} catch (e) {
  bad(`FLOW FAILURE: ${e.message}`);
  try { await page.screenshot({ path: OUT + 'flowfail.png' }); } catch {}
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ REDUCE-MOTION: ${checks - fails}/${checks} checks passed` : `\n✅ REDUCE-MOTION: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);