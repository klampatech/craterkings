// test/quick-mode-change-ui.mjs — bead 107: browser proof of the quick-mode
// selector change. UI flow only: read #quickMode.value (default), select a
// different mode -> value changes.
//
// Usage: CK_URL=http://localhost:38xx CK_WEATHER_TEST=1 node test/quick-mode-change-ui.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v107/', import.meta.url));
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

  console.log('\n--- quick-mode selector change (UI flow) ---');

  { const v = await page.evaluate(() => document.getElementById('quickMode').value);
    ok(`default quick mode = ${v}`);
  }
  { const target = await page.evaluate(() => {
      const opts = [...document.querySelectorAll('#quickMode option')].map(o => o.value);
      return opts.find(v => v !== document.getElementById('quickMode').value);
    });
    await page.select('#quickMode', target);
    const v = await page.evaluate(() => document.getElementById('quickMode').value);
    if (v === target) ok(`selecting "${target}" updates #quickMode.value`);
    else bad(`quickMode value: ${v} (expected ${target})`);
  }
  await page.screenshot({ path: OUT + '00-menu.png' });

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ QUICK-MODE: ${checks - fails}/${checks} checks passed` : `\n✅ QUICK-MODE: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);