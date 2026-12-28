// test/loadout-submit.mjs — bead 138: loadout submit button state.
// Real contract (updateSubmitBtn): submit is enabled only at exactly 6
// selected (non-beacon, non-quick). Asserts: 0 selected → disabled; 6 →
// enabled; 5 → disabled again. Strengthening only.
//
// Usage: CK_URL=http://localhost:38xx node test/loadout-submit.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v138/', import.meta.url));
mkdirSync(OUT, { recursive: true });

let checks = 0, fails = 0;
const ok = (m) => { checks++; console.log('  ✓ ' + m); };
const bad = (m) => { checks++; fails++; console.log('  ✗ ' + m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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

const btn = () => page.evaluate(() => ({ disabled: document.getElementById('btnSubmitLoadout').disabled, text: document.getElementById('btnSubmitLoadout').textContent.trim(), count: document.getElementById('loadoutCount').textContent }));

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { document.getElementById('nameInput').value = 'SubmitTester'; });
  await page.select('#quickSize', '1');
  await page.click('#btnPractice');
  await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });
  await page.click('.tc-action');
  await page.waitForSelector('#select:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { [...document.querySelectorAll('.char-card')].find((c) => c.textContent.includes('Marlo')).click(); });
  await page.click('#btnPickChar');
  await page.waitForSelector('#loadout:not(.hidden)', { timeout: 8000 });

  { const b = await btn();
    if (b.disabled && /0\/6/.test(b.count)) ok(`0 selected: submit disabled ("${b.count}")`);
    else bad(`0 selected: ${JSON.stringify(b)}`);
  }

  await page.evaluate(() => { [...document.querySelectorAll('.pool-item')].filter((b) => !b.classList.contains('disabled')).slice(0, 6).forEach((b) => b.click()); });
  await sleep(200);
  { const b = await btn();
    if (!b.disabled && /6\/6/.test(b.count)) ok(`6 selected: submit enabled ("${b.count}")`);
    else bad(`6 selected: ${JSON.stringify(b)}`);
  }

  await page.evaluate(() => { [...document.querySelectorAll('.pool-item')].filter((b) => !b.classList.contains('disabled')).slice(0, 1).forEach((b) => b.click()); });
  await sleep(200);
  { const b = await btn();
    if (b.disabled && /5\/6/.test(b.count)) ok(`5 selected: submit disabled again ("${b.count}")`);
    else bad(`5 selected: ${JSON.stringify(b)}`);
  }
  await page.screenshot({ path: OUT + '00-submit-state.png' });

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} catch (e) {
  bad(`FLOW FAILURE: ${e.message}`);
  try { await page.screenshot({ path: OUT + 'flowfail.png' }); } catch {}
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ LOADOUT-SUBMIT: ${checks - fails}/${checks} checks passed` : `\n✅ LOADOUT-SUBMIT: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);