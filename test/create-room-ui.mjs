// test/create-room-ui.mjs — bead 96: browser proof of the room-creation UI.
// Menu → Create room → fill name → create → the #room screen shows up
// carrying the typed name in #roomTitle.
//
// Usage: CK_URL=http://localhost:38xx CK_WEATHER_TEST=1 node test/create-room-ui.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v96/', import.meta.url));
mkdirSync(OUT, { recursive: true });

let checks = 0, fails = 0;
const ok = (m) => { checks++; console.log('  ✓ ' + m); };
const bad = (m) => { checks++; fails++; console.log('  ✗ ' + m); };
const NAME = 'LaneRoom';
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

  console.log('\n--- room-creation UI ---');

  // the create screen renders with its fields
  await page.click('#btnCreate');
  await page.waitForSelector('#createRoom:not(.hidden)', { timeout: 8000 });
  { const s = await page.evaluate(() => ({
      name: !!document.getElementById('crName'),
      mode: document.getElementById('crMode').value,
      size: document.getElementById('crSize').value,
      create: !!document.getElementById('btnDoCreate'),
    }));
    if (s.name && s.create) ok(`create screen renders with fields (mode ${s.mode}, size ${s.size})`);
    else bad(`create screen: ${JSON.stringify(s)}`);
  }
  await page.screenshot({ path: OUT + '00-create.png' });

  // fill name + beacon + 1v1 → create → #room shows the typed name
  await page.evaluate(() => { document.getElementById('crName').value = 'LaneRoom'; });
  await page.select('#crMode', 'beacon');
  await page.select('#crSize', '1');
  await page.click('#btnDoCreate');
  await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });
  await sleep(200);
  { const t = await page.evaluate(() => document.getElementById('roomTitle').textContent);
    if (t === NAME) ok(`room screen carries the typed name ("${t}")`);
    else bad(`roomTitle: "${t}"`);
  }
  await page.screenshot({ path: OUT + '01-room.png' });

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ CREATE-ROOM-UI: ${checks - fails}/${checks} checks passed` : `\n✅ CREATE-ROOM-UI: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);