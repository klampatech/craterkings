// test/browser-refresh.mjs — bead 146: browser Refresh re-renders the list
// and the channel tabs are safe. Strengthening only.
//
// Usage: CK_URL=http://localhost:38xx node test/browser-refresh.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v146/', import.meta.url));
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

const listN = () => page.evaluate(() => document.getElementById('roomList').children.length);

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { document.getElementById('nameInput').value = 'RefreshTester'; });
  await page.click('#btnBrowse');
  await page.waitForSelector('#browser:not(.hidden)', { timeout: 8000 });
  { const n = await listN();
    if (n > 0) ok(`browser renders the list (${n} row/empty-state)`);
    else bad('list rendered empty');
  }

  await page.click('#btnRefreshRooms');
  await sleep(400);
  { const n = await listN();
    if (n > 0) ok(`Refresh re-renders the list (${n} row/empty-state)`);
    else bad('refresh emptied the list');
  }

  const chs = await page.evaluate(() => [...document.querySelectorAll('.channel-btn')].map((b) => b.dataset.ch));
  for (const c of chs) { await page.evaluate((ch) => document.querySelector(`.channel-btn[data-ch="${ch}"]`).click(), c); await sleep(150); }
  { const n = await listN();
    if (n > 0 && pageErrors.length === 0) ok(`channel tabs safe (${chs.length} clicked: ${chs.join(',')})`);
    else bad(`channel tabs: n=${n} errors=${pageErrors.slice(0, 2).join('|')}`);
  }
  await page.screenshot({ path: OUT + '00-browser-refresh.png' });
  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} catch (e) {
  bad(`FLOW FAILURE: ${e.message}`);
  try { await page.screenshot({ path: OUT + 'flowfail.png' }); } catch {}
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ BROWSER-REFRESH: ${checks - fails}/${checks} checks passed` : `\n✅ BROWSER-REFRESH: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);