// test/fighter-select-ui.mjs — bead 99: browser proof of the fighter-select
// screen. UI flow only: #select renders a card per character; clicking
// Trixabelle opens #loadout with her own pool.
//
// Usage: CK_URL=http://localhost:38xx CK_WEATHER_TEST=1 node test/fighter-select-ui.mjs
import puppeteer from 'puppeteer-core';
import { CHARACTERS } from '../shared/data.js';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v99/', import.meta.url));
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
page.on('console', m => { if (m.type() === 'error') pageErrors.push(m.text()); });
page.on('pageerror', e => pageErrors.push(String(e)));

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  await page.click('#btnCreate');
  await page.waitForSelector('#createRoom:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { document.getElementById('crName').value = 'SelectRoom'; });
  await page.select('#crMode', 'beacon');
  await page.select('#crSize', '1');
  await page.click('#btnDoCreate');
  await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });
  await page.click('.tc-action');
  await page.waitForSelector('#select:not(.hidden)', { timeout: 8000 });

  console.log('\n--- fighter-select screen (UI flow) ---');

  { const n = await page.evaluate(() => document.querySelectorAll('.char-card').length);
    const want = Object.keys(CHARACTERS).length;
    if (n === want) ok(`select renders all ${want} character cards`);
    else bad(`cards: ${n} (expected ${want})`);
  }
  await page.screenshot({ path: OUT + '00-select.png' });

  // click Trixabelle → her pool
  await page.evaluate(() => { [...document.querySelectorAll('.char-card')].find(c => c.textContent.includes('Trix')).click(); });
  await page.click('#btnPickChar');
  await page.waitForSelector('#loadout:not(.hidden)', { timeout: 8000 });
  { const s = await page.evaluate(() => ({
      name: document.querySelector('#loadout .char-card .card-title, #loadout h1')?.textContent || '',
      pool: document.querySelectorAll('.pool-item').length,
    }));
    const want = CHARACTERS.trix.pool.length;
    if (s.pool === want) ok(`Trixabelle's pool renders (${s.pool}/${want} items)`);
    else bad(`trix pool: ${s.pool} (expected ${want})`);
  }
  await page.screenshot({ path: OUT + '01-trix.png' });

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ FIGHTER-SELECT: ${checks - fails}/${checks} checks passed` : `\n✅ FIGHTER-SELECT: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);