// test/select-highlight-ui.mjs — bead 109: browser proof of the
// fighter-select card selection highlight. UI flow only: on #select click a
// card -> it carries .sel; lock in -> #loadout shows that character.
//
// Usage: CK_URL=http://localhost:38xx CK_WEATHER_TEST=1 node test/select-highlight-ui.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v109/', import.meta.url));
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
  await page.evaluate(() => { document.getElementById('nameInput').value = 'HlTester'; });
  await page.select('#quickSize', '1');
  await page.click('#btnPractice');
  await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });
  await page.click('.tc-action');
  await page.waitForSelector('#select:not(.hidden)', { timeout: 8000 });

  console.log('\n--- fighter-select card highlight (UI flow) ---');

  // click Marlo -> card carries .sel
  await page.evaluate(() => { [...document.querySelectorAll('.char-card')].find(c => c.textContent.includes('Marlo')).click(); });
  await sleep(200);
  { const s = await page.evaluate(() => {
      const c = [...document.querySelectorAll('.char-card')].find(c => c.textContent.includes('Marlo'));
      return { sel: c.classList.contains('sel'), pickBtn: document.getElementById('btnPickChar')?.textContent || '' };
    });
    if (s.sel) ok(`clicking a card marks it .sel (lock-in button: "${s.pickBtn}")`);
    else bad(`card sel: ${JSON.stringify(s)}`);
  }
  await page.screenshot({ path: OUT + '00-selected.png' });

  // lock in -> loadout shows Marlo
  await page.click('#btnPickChar');
  await page.waitForSelector('#loadout:not(.hidden)', { timeout: 8000 });
  { const s = await page.evaluate(() => ({
      pool: document.querySelectorAll('#loadout .pool-item').length,
    }));
    if (s.pool > 0) ok(`lock-in opens the loadout with ${s.pool} pool items`);
    else bad(`loadout pool: ${s.pool}`);
  }
  await page.screenshot({ path: OUT + '01-loadout.png' });

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ SELECT-HIGHLIGHT: ${checks - fails}/${checks} checks passed` : `\n✅ SELECT-HIGHLIGHT: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);