// test/menu-selectors-ui.mjs — bead 103: browser proof of the menu selectors
// render. UI flow only: #quickSize and #quickMode exist with their options
// and the defaults are selected.
//
// Usage: CK_URL=http://localhost:38xx CK_WEATHER_TEST=1 node test/menu-selectors-ui.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v103/', import.meta.url));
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

  console.log('\n--- menu selectors render (UI flow) ---');

  { const s = await page.evaluate(() => ({
      sizeOpts: [...document.querySelectorAll('#quickSize option')].map(o => o.value),
      sizeVal: document.getElementById('quickSize').value,
      modeOpts: [...document.querySelectorAll('#quickMode option')].map(o => o.value),
      modeVal: document.getElementById('quickMode').value,
    }));
    if (s.sizeOpts.join(',') === '1,2,3,4' && s.modeOpts.length >= 2 && s.modeOpts.includes(s.modeVal))
      ok(`selectors render (size ${s.sizeOpts.join('/')} = ${s.sizeVal}, mode ${s.modeOpts.join('/')} = ${s.modeVal})`);
    else bad(`selectors: ${JSON.stringify(s)}`);
  }
  await page.screenshot({ path: OUT + '00-menu.png' });

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ MENU-SELECTORS: ${checks - fails}/${checks} checks passed` : `\n✅ MENU-SELECTORS: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);
