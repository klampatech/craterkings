// test/leave-room-ui.mjs — bead 97: browser proof of leave-room + re-create.
// UI flow only: create (name A) -> #room carries A -> Leave room -> #menu ->
// create again (name B) -> #room carries B.
//
// Usage: CK_URL=http://localhost:38xx CK_WEATHER_TEST=1 node test/leave-room-ui.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v97/', import.meta.url));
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

const create = async (name) => {
  await page.click('#btnCreate');
  await page.waitForSelector('#createRoom:not(.hidden)', { timeout: 8000 });
  await page.evaluate((n) => { document.getElementById('crName').value = n; }, name);
  await page.select('#crMode', 'beacon');
  await page.select('#crSize', '1');
  await page.click('#btnDoCreate');
  await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });
  await sleep(200);
  return page.evaluate(() => document.getElementById('roomTitle').textContent);
};

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });

  console.log('\n--- leave room + re-create (UI flow) ---');

  { const t = await create('RoomA');
    if (t === 'RoomA') ok(`created room carries name ("${t}")`);
    else bad(`create A: "${t}"`);
  }
  await page.screenshot({ path: OUT + '00-roomA.png' });

  await page.click('#btnLeaveRoom');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  ok('leave room returns to the menu');
  await page.screenshot({ path: OUT + '01-menu.png' });

  { const t = await create('RoomB');
    if (t === 'RoomB') ok(`re-create carries the new name ("${t}")`);
    else bad(`create B: "${t}"`);
  }
  await page.screenshot({ path: OUT + '02-roomB.png' });

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ LEAVE-ROOM-UI: ${checks - fails}/${checks} checks passed` : `\n✅ LEAVE-ROOM-UI: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);