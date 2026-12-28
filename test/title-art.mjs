// test/title-art.mjs — bead 144: title-screen art assets load.
// Asserts: the title screen's generated art (keyart + logo) and the menu
// logo render (naturalWidth > 0, complete) — a missing/broken generated
// asset is caught deterministically. Strengthening only.
//
// Usage: CK_URL=http://localhost:38xx node test/title-art.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v144/', import.meta.url));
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

const imgOk = (sel) => page.evaluate((s) => {
  const el = document.querySelector(s);
  return !!el && el.complete && el.naturalWidth > 0;
}, sel);

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  { const a = await imgOk('.title-art'), l = await imgOk('.title-logo');
    if (a && l) ok('title screen: keyart + logo load (naturalWidth > 0)');
    else bad(`title art: keyart=${a} logo=${l}`);
  }
  await page.screenshot({ path: OUT + '00-title.png' });

  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  { const m = await imgOk('.menu-logo');
    if (m) ok('menu: logo loads');
    else bad('menu logo did not load');
  }
  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} catch (e) {
  bad(`FLOW FAILURE: ${e.message}`);
  try { await page.screenshot({ path: OUT + 'flowfail.png' }); } catch {}
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ TITLE-ART: ${checks - fails}/${checks} checks passed` : `\n✅ TITLE-ART: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);