// test/settings-overlay.mjs — bead 150: settings overlay opens and closes.
// Asserts: menu → gear FAB → #settings visible → Back → #menu visible.
// Strengthening only.
//
// Usage: CK_URL=http://localhost:38xx node test/settings-overlay.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v150/', import.meta.url));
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

const vis = (id) => page.evaluate((i) => {
  const el = document.getElementById(i);
  const r = el.getBoundingClientRect();
  return !el.classList.contains('hidden') && r.width > 0;
}, id);

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });

  await page.click('#btnSettingsOpen');
  await page.waitForSelector('#settings:not(.hidden)', { timeout: 8000 });
  if (await vis('settings')) ok('settings overlay opens from the menu gear');
  else bad('settings did not open');
  await page.screenshot({ path: OUT + '00-settings.png' });

  await page.click('#btnSettingsBack');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  if (await vis('menu') && !(await vis('settings'))) ok('Back closes settings → menu');
  else bad('back did not return to menu');

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} catch (e) {
  bad(`FLOW FAILURE: ${e.message}`);
  try { await page.screenshot({ path: OUT + 'flowfail.png' }); } catch {}
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ SETTINGS-OVERLAY: ${checks - fails}/${checks} checks passed` : `\n✅ SETTINGS-OVERLAY: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);