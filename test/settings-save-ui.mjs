// test/settings-save-ui.mjs — bead 111: browser proof of the settings save.
// UI flow only: Settings -> set Master slider 50 -> Save settings -> panel
// closes; re-open -> Master reads 50 (persisted).
//
// Usage: CK_URL=http://localhost:38xx CK_WEATHER_TEST=1 node test/settings-save-ui.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v111/', import.meta.url));
mkdirSync(OUT, { recursive: true });

let checks = 0, fails = 0;
const ok = (m) => { checks++; console.log('  ✓ ' + m); };
const bad = (m) => { checks++; fails++; console.log('  ✗ ' + m); };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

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

const masterVal = () => page.evaluate(() => document.getElementById('setMaster').value);

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });

  console.log('\n--- settings save (UI flow) ---');

  await page.click('#btnSettingsOpen');
  await page.waitForSelector('#settings:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { document.getElementById('setMaster').value = '50'; });
  await page.click('#btnSettingsSave');
  await sleep(300);
  { const s = await page.evaluate(() => ({ settingsHidden: document.getElementById('settings').classList.contains('hidden'), menu: !document.getElementById('menu').classList.contains('hidden') }));
    if (s.settingsHidden && s.menu) ok('Save settings closes the panel back to the menu');
    else bad(`save close: ${JSON.stringify(s)}`);
  }
  await page.screenshot({ path: OUT + '00-saved.png' });

  // re-open -> Master reads 50 (persisted)
  await page.click('#btnSettingsOpen');
  await page.waitForSelector('#settings:not(.hidden)', { timeout: 8000 });
  { const v = await masterVal();
    if (v === '50') ok(`re-open shows the saved Master value (${v})`);
    else bad(`master after reopen: ${v}`);
  }
  await page.screenshot({ path: OUT + '01-reopen.png' });

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ SETTINGS-SAVE: ${checks - fails}/${checks} checks passed` : `\n✅ SETTINGS-SAVE: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);