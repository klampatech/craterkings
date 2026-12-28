// test/room-screen.mjs — bead 158: room screen shows creator callsign + bot slot.
// Asserts: #room shows the creator's callsign and a bot player row (🤖).
//
// Usage: CK_URL=http://localhost:38xx node test/room-screen.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v158/', import.meta.url));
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
  await page.evaluate(() => { document.getElementById('nameInput').value = 'RoomTester'; });
  await page.select('#quickSize', '1');
  await page.click('#btnPractice');
  await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });
  { const t = await page.evaluate(() => document.getElementById('room').textContent);
    if (/RoomTester/.test(t)) ok('room shows the creator callsign');
    else bad('callsign missing from room');
  }
  { const bot = await page.evaluate(() => [...document.querySelectorAll('#room .tc-pname')].some((e) => /🤖/.test(e.textContent)));
    if (bot) ok('practice bot slot renders (🤖 row)');
    else bad('no bot row in room');
  }
  await page.screenshot({ path: OUT + '00-room.png' });
  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} catch (e) {
  bad(`FLOW FAILURE: ${e.message}`);
  try { await page.screenshot({ path: OUT + 'flowfail.png' }); } catch {}
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ ROOM-SCREEN: ${checks - fails}/${checks} checks passed` : `\n✅ ROOM-SCREEN: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);