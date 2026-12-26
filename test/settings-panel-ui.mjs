// test/settings-panel-ui.mjs — bead 106: browser proof of the settings panel.
// UI flow only: menu -> Settings -> #settings shows with its columns ->
// Back -> #menu.
//
// Usage: CK_URL=http://localhost:38xx CK_WEATHER_TEST=1 node test/settings-panel-ui.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v106/', import.meta.url));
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

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });

  console.log('\n--- settings panel (UI flow) ---');

  await page.click('#btnSettingsOpen');
  await page.waitForSelector('#settings:not(.hidden)', { timeout: 8000 });
  { const s = await page.evaluate(() => ({
      cols: document.querySelectorAll('#settings .settings-col').length,
      sliders: document.querySelectorAll('#settings input[type=range]').length,
      checks: document.querySelectorAll('#settings input[type=checkbox]').length,
    }));
    if (s.cols >= 1 && s.sliders >= 3 && s.checks >= 3) ok(`settings panel renders (${s.cols} col-group, ${s.sliders} sliders, ${s.checks} toggles)`);
    else bad(`settings panel: ${JSON.stringify(s)}`);
  }
  await page.screenshot({ path: OUT + '00-settings.png' });

  await page.click('#btnSettingsBack');
  await sleep(300);
  { const s = await page.evaluate(() => ({ settingsHidden: document.getElementById('settings').classList.contains('hidden'), menu: !document.getElementById('menu').classList.contains('hidden') }));
    if (s.settingsHidden && s.menu) ok('Back returns to the menu and hides settings');
    else bad(`back: ${JSON.stringify(s)}`);
  }
  await page.screenshot({ path: OUT + '01-menu.png' });

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ SETTINGS-PANEL: ${checks - fails}/${checks} checks passed` : `\n✅ SETTINGS-PANEL: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);