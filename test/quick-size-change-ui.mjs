// test/quick-size-change-ui.mjs — bead 105: browser proof of the quick-size
// selector change. UI flow only: read #quickSize.value (default), select 3
// -> value 3.
//
// Usage: CK_URL=http://localhost:38xx CK_WEATHER_TEST=1 node test/quick-size-change-ui.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v105/', import.meta.url));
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
page.on('console', m => { if (m.type() === 'error') pageErrors.push(m.text()); });
page.on('pageerror', e => pageErrors.push(String(e)));

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });

  console.log('\n--- quick-size selector change (UI flow) ---');

  { const v = await page.evaluate(() => document.getElementById('quickSize').value);
    ok(`default quick size = ${v}`);
  }
  await page.select('#quickSize', '3');
  { const v = await page.evaluate(() => document.getElementById('quickSize').value);
    if (v === '3') ok('selecting 3 updates #quickSize.value to 3');
    else bad(`quickSize value: ${v}`);
  }
  await page.screenshot({ path: OUT + '00-menu.png' });

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ QUICK-SIZE: ${checks - fails}/${checks} checks passed` : `\n✅ QUICK-SIZE: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);