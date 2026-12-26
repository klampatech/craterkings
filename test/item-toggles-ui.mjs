// test/item-toggles-ui.mjs — bead 98: browser proof of the create-screen
// item toggles. UI flow only: with "No ultimates" selected on #createRoom,
// the loadout pool's ultimates group renders fully disabled; with "All
// items" it renders enabled.
//
// Usage: CK_URL=http://localhost:38xx CK_WEATHER_TEST=1 node test/item-toggles-ui.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v98/', import.meta.url));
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

const ultStats = () => page.evaluate(() => {
  const g = [...document.querySelectorAll('.pool-group')].find(g => /ult/i.test(g.querySelector('.card-title')?.textContent || ''));
  if (!g) return null;
  const items = [...g.querySelectorAll('.pool-item')];
  return { total: items.length, disabled: items.filter(b => b.classList.contains('disabled')).length };
});

const flow = async (name, toggle) => {
  await page.click('#btnCreate');
  await page.waitForSelector('#createRoom:not(.hidden)', { timeout: 8000 });
  await page.evaluate((n) => { document.getElementById('crName').value = n; }, name);
  if (toggle) await page.click(`[data-items="${toggle}"]`);
  await page.click('#btnDoCreate');
  await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });
  await page.click('.tc-action');
  await page.waitForSelector('#select:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { [...document.querySelectorAll('.char-card')].find(c => c.textContent.includes('Marlo')).click(); });
  await page.click('#btnPickChar');
  await page.waitForSelector('#loadout:not(.hidden)', { timeout: 8000 });
  return ultStats();
};

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });

  console.log('\n--- create-screen item toggles (UI flow) ---');

  // no-ultimates: ultimates group fully disabled
  { const s = await flow('ToggleNoult', 'noult');
    if (s && s.total > 0 && s.disabled === s.total) ok(`no-ultimates: ultimates group fully disabled (${s.disabled}/${s.total})`);
    else bad(`no-ultimates: ${JSON.stringify(s)}`);
  }
  await page.screenshot({ path: OUT + '00-noult.png' });

  // all items: ultimates enabled
  await page.reload({ waitUntil: 'networkidle0' });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  { const s = await flow('ToggleAll', 'all');
    if (s && s.total > 0 && s.disabled === 0) ok(`all-items: ultimates group enabled (${s.total}/${s.total})`);
    else bad(`all-items: ${JSON.stringify(s)}`);
  }
  await page.screenshot({ path: OUT + '01-all.png' });

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ ITEM-TOGGLES: ${checks - fails}/${checks} checks passed` : `\n✅ ITEM-TOGGLES: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);