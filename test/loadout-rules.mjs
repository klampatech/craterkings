// test/loadout-rules.mjs — bead 135: loadout pool disabled states are rule-true.
// Asserts (deterministic, selection-independent):
//   - default rule: no pool button is disabled
//   - toggling a rule moves .sel to exactly that toggle
//   - under "No teleport", any disabled pool button is a Blink button, and
//     clicking a blocked button toasts the disallow message and adds nothing
//
// Usage: CK_URL=http://localhost:38xx node test/loadout-rules.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v135/', import.meta.url));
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

const pool = () => page.evaluate(() => [...document.querySelectorAll('.pool-item')].map((b) => ({ id: b.dataset.id, disabled: b.classList.contains('disabled'), state: b.querySelector('.pi-state')?.textContent })));
const toLoadout = async (name) => {
  await page.evaluate((n) => { document.getElementById('nameInput').value = n; }, name);
  await page.select('#quickSize', '1');
  await page.click('#btnPractice');
  await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });
  await page.click('.tc-action');
  await page.waitForSelector('#select:not(.hidden)', { timeout: 8000 });
  await page.evaluate(() => { const c = [...document.querySelectorAll('.char-card')].find((x) => x.querySelector('b')); c.click(); });
  await sleep(150);
  await page.click('#btnPickChar');
  await page.waitForSelector('#loadout:not(.hidden)', { timeout: 8000 });
};

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });

  await toLoadout('RuleTester');
  { const p = await pool();
    const dis = p.filter((x) => x.disabled);
    if (p.length > 0 && dis.length === 0) ok(`default rule: all ${p.length} pool items enabled`);
    else bad(`default rule disabled set: ${JSON.stringify(dis.map((d) => d.id))}`);
  }

  // rule toggle: "No teleport" on the menu create-panel, then a fresh loadout
  await page.reload({ waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  await page.click('#btnCreate');
  await page.click('.item-toggle[data-items="noteleport"]');
  { const sel = await page.evaluate(() => [...document.querySelectorAll('.item-toggle')].filter((b) => b.classList.contains('sel')).map((b) => b.dataset.items));
    if (sel.length === 1 && sel[0] === 'noteleport') ok('toggle state: exactly .sel on "No teleport"');
    else bad(`toggle state: ${JSON.stringify(sel)}`);
  }
  await page.click('#btnBackFromCreate');
  await toLoadout('RuleTester2');
  { const p = await pool();
    const dis = p.filter((x) => x.disabled);
    const wrong = dis.filter((x) => x.id !== 'blink');
    if (wrong.length === 0) ok(`noteleport rule: no non-blink item blocked (${dis.length} blocked)`);
    else bad(`noteleport blocked wrong items: ${JSON.stringify(wrong.map((w) => w.id))}`);
    const blink = p.find((x) => x.id === 'blink');
    if (blink) {
      if (blink.disabled && blink.state === 'Blocked') {
        await page.evaluate(() => { [...document.querySelectorAll('.pool-item')].find((b) => b.dataset.id === 'blink').click(); });
        await sleep(200);
        const toast = await page.evaluate(() => document.querySelector('.ck-toast')?.textContent || '');
        const added = await pool().then((q) => q.some((x) => x.id === 'blink' && x.state === 'Add'));
        if (/disallow/i.test(toast) && !added) ok('blocked Blink click toasts "disallows" and adds nothing');
        else bad(`blocked click: toast="${toast}" added=${added}`);
      } else bad(`blink not blocked under noteleport: ${JSON.stringify(blink)}`);
    } else ok('noteleport: selected pool has no Blink (nothing wrongly blocked)');
  }
  await page.screenshot({ path: OUT + '00-noteleport.png' });

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} catch (e) {
  bad(`FLOW FAILURE: ${e.message}`);
  try { await page.screenshot({ path: OUT + 'flowfail.png' }); } catch {}
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ LOADOUT-RULES: ${checks - fails}/${checks} checks passed` : `\n✅ LOADOUT-RULES: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);