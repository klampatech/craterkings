// test/loadout-ui.mjs — bead 92: browser proof of the fighter-select /
// loadout UI. Practice room (size 1): the pool renders the character's whole
// pool, six picks enable `#btnSubmitLoadout` ("Lock in loadout"), submitting locks
// the loadout and the practice channel auto-starts the match.
//
// Usage: CK_URL=http://localhost:38xx CK_WEATHER_TEST=1 node test/loadout-ui.mjs
import puppeteer from 'puppeteer-core';
import { CHARACTERS } from '../shared/data.js';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v92/', import.meta.url));
mkdirSync(OUT, { recursive: true });

let checks = 0, fails = 0;
const ok = (m) => { checks++; console.log('  ✓ ' + m); };
const bad = (m) => { checks++; fails++; console.log('  ✗ ' + m); };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const MARLO = CHARACTERS.marlo;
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
  await page.evaluate(() => { document.getElementById('nameInput').value = 'LoadoutTester'; });
  await page.select('#quickSize', '1');
  await page.click('#btnPractice');
  await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });
  await page.click('.tc-action');            // choose fighter
  await page.waitForSelector('#select:not(.hidden)', { timeout: 8000 });

  console.log('\n--- fighter select / loadout UI (practice, size 1) ---');

  // pick Marlo → loadout screen renders his whole pool
  await page.evaluate(() => { [...document.querySelectorAll('.char-card')].find(c => c.textContent.includes('Marlo')).click(); });
  await page.click('#btnPickChar');
  await page.waitForSelector('#loadout:not(.hidden)', { timeout: 8000 });
  { const n = await page.evaluate(() => document.querySelectorAll('.pool-item').length);
    if (n === MARLO.pool.length) ok(`pool renders all ${MARLO.pool.length} of Marlo's items`);
    else bad(`pool: ${n} buttons (expected ${MARLO.pool.length})`);
  }
  await page.screenshot({ path: OUT + '00-select.png' });

  // six picks → count 6/6 + submit enabled
  await page.evaluate(() => { [...document.querySelectorAll('.pool-item')].filter(b => !b.classList.contains('disabled')).slice(0, 6).forEach(b => b.click()); });
  await sleep(150);
  { const s = await page.evaluate(() => ({
      count: document.getElementById('loadoutCount').textContent,
      disabled: document.getElementById('btnSubmitLoadout').disabled,
      label: document.getElementById('btnSubmitLoadout').textContent,
    }));
    if (s.count === '6/6' && !s.disabled)
      ok(`six picks: count "${s.count}", submit enabled ("${s.label}")`);
    else bad(`six picks: ${JSON.stringify(s)}`);
  }
  await page.screenshot({ path: OUT + '01-six.png' });

  // submit locks + practice auto-starts into the match
  await page.click('#btnSubmitLoadout');
  await page.waitForSelector('#game:not(.hidden)', { timeout: 15000 });
  await sleep(300);
  { const s = await page.evaluate(() => ({
      items: [...document.querySelectorAll('#weaponBar .wbtn')].filter(b => /×/.test(b.querySelector('.wb-meta')?.textContent || '')).length,
    }));
    if (s.items === 6) ok(`submit locks the loadout: bar shows 6 item buttons with ammo`);
    else bad(`bar items: ${s.items}`);
  }
  await page.screenshot({ path: OUT + '02-ingame.png' });

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ LOADOUT-UI: ${checks - fails}/${checks} checks passed` : `\n✅ LOADOUT-UI: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);