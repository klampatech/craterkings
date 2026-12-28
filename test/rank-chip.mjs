// test/rank-chip.mjs — bead 148: rank/gold chip renders (browser screen).
// Asserts #rankChip is visible with rank + gold text. Strengthening only.
//
// Usage: CK_URL=http://localhost:38xx node test/rank-chip.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v148/', import.meta.url));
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
  await page.click('#btnBrowse');
  await page.waitForSelector('#browser:not(.hidden)', { timeout: 8000 });

  { const c = await page.evaluate(() => {
      const el = document.getElementById('rankChip');
      const r = el.getBoundingClientRect();
      return { visible: r.width > 0 && r.height > 0, text: el.textContent };
    });
    if (c.visible && /Recruit/.test(c.text) && /Gold/.test(c.text)) ok(`rank/gold chip renders ("${c.text.replace(/\s+/g, ' ').trim()}")`);
    else bad(`rank chip: ${JSON.stringify(c)}`);
  }
  await page.screenshot({ path: OUT + '00-rank-chip.png' });
  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} catch (e) {
  bad(`FLOW FAILURE: ${e.message}`);
  try { await page.screenshot({ path: OUT + 'flowfail.png' }); } catch {}
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ RANK-CHIP: ${checks - fails}/${checks} checks passed` : `\n✅ RANK-CHIP: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);