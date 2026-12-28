// test/settings-persist.mjs — bead 151: settings persist across reload.
// Set master slider → reload → value survives via ck_settings localStorage.
//
// Usage: CK_URL=http://localhost:38xx node test/settings-persist.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v151/', import.meta.url));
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

const master = () => page.evaluate(() => document.getElementById('setMaster').value);

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  await page.click('#btnSettingsOpen');
  await page.waitForSelector('#settings:not(.hidden)', { timeout: 8000 });

  await page.evaluate(() => {
    const el = document.getElementById('setMaster');
    el.value = '30';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.click('#btnSettingsSave'); // explicit save button
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('ck_settings') || '{}');
    window.__saved = s.master;
  });
  { const s = await page.evaluate(() => window.__saved);
    if (s === 30) ok('master set to 30 and saved to ck_settings');
    else bad(`saved master: ${s}`);
  }

  await page.reload({ waitUntil: 'networkidle0' });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  await page.click('#btnSettingsOpen');
  await page.waitForSelector('#settings:not(.hidden)', { timeout: 8000 });
  { const v = await master();
    if (v === '30') ok('master survives reload (30)');
    else bad(`after reload master: ${v}`);
  }
  await page.screenshot({ path: OUT + '00-persist.png' });
  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} catch (e) {
  bad(`FLOW FAILURE: ${e.message}`);
  try { await page.screenshot({ path: OUT + 'flowfail.png' }); } catch {}
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ SETTINGS-PERSIST: ${checks - fails}/${checks} checks passed` : `\n✅ SETTINGS-PERSIST: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);