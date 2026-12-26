// test/wind-off-ui.mjs — bead 100: browser proof of the wind-off toggle.
// UI flow only: create a beacon room with wind OFF -> the gauge reads
// "Wind calm" on our turn and stays calm across turns (no drift).
//
// Usage: CK_URL=http://localhost:38xx CK_WEATHER_TEST=1 node test/wind-off-ui.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v100/', import.meta.url));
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
  await page.click('#btnCreate');
  await page.waitForSelector('#createRoom:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { document.getElementById('crName').value = 'CalmRoom'; });
  await page.select('#crMode', 'beacon');
  await page.select('#crSize', '1');
  await page.select('#crWindSel', 'off');
  await page.click('#btnDoCreate');
  await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });
  await page.click('.tc-action');
  await page.waitForSelector('#select:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { [...document.querySelectorAll('.char-card')].find(c => c.textContent.includes('Marlo')).click(); });
  await page.click('#btnPickChar');
  await page.waitForSelector('#loadout:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { [...document.querySelectorAll('.pool-item')].filter(b => !b.classList.contains('disabled')).slice(0, 6).forEach(b => b.click()); });
  await page.click('#btnSubmitLoadout');
  await page.waitForSelector('#game:not(.hidden)', { timeout: 15000 });
  await sleep(400);

  console.log('\n--- wind-off toggle (UI flow) ---');

  const label = () => page.evaluate(() => document.getElementById('windLabel').textContent);
  { const t = await label();
    if (t === 'Wind calm') ok(`wind off: gauge reads "${t}" on our turn`);
    else bad(`wind off turn 1: "${t}"`);
  }
  await page.screenshot({ path: OUT + '00-calm.png' });

  // no drift across turns
  await page.click('#btnSkipTurn');
  await sleep(1500);
  { const t = await label();
    if (t === 'Wind calm') ok(`wind off: still "${t}" after a turn (no drift)`);
    else bad(`wind off after turn: "${t}"`);
  }
  await page.screenshot({ path: OUT + '01-calm2.png' });

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ WIND-OFF: ${checks - fails}/${checks} checks passed` : `\n✅ WIND-OFF: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);