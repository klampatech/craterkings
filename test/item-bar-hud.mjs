// test/item-bar-hud.mjs — bead 90: browser proof of the item bar ammo.
// Solo BEACON room over the captured socket. The bar renders loadout items
// with `×<ammo>` meta; using an item drops the meta by one on the state
// echo, and 0 ammo renders `out` + disabled. lobber is aim=ap (Space
// release fires it); proxMine is aim=self (the bar grows a USE button).
//
// Usage: CK_URL=http://localhost:38xx CK_WEATHER_TEST=1 node test/item-bar-hud.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v90/', import.meta.url));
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

await page.evaluateOnNewDocument(() => {
  const Real = window.WebSocket;
  window.WebSocket = function (...a) { const ws = new Real(...a); window.__ws = ws; return ws; };
  window.WebSocket.prototype = Real.prototype;
});

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  await page.waitForFunction(() => window.__ws && window.__ws.readyState === 1, { timeout: 10000 });
  const send = (m) => page.evaluate((mm) => window.__ws.send(JSON.stringify(mm)), m);

  await send({ t: 'setName', name: 'BarItem' });
  await send({ t: 'createRoom', room: { name: 'bar', mode: 'beacon', size: 1, lives: 99, botLevel: 'veteran', world: 'cinder' } });
  await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });
  await send({ t: 'select', char: 'marlo', loadout: ['lobber', 'proxMine', 'fuseStick'] });
  await send({ t: 'startMatch' });
  await page.waitForSelector('#game:not(.hidden)', { timeout: 10000 });
  await send({ t: 'pass' });
  await page.waitForFunction(() => window.__ckGame && window.__ckGame.myTurn, { timeout: 10000 });
  await sleep(300);

  const barBtn = (name) => page.evaluate((nm) => {
    const b = [...document.querySelectorAll('#weaponBar .wbtn')].find(x => (x.querySelector('.wb-name')?.textContent || '') === nm);
    if (!b) return null;
    return { meta: b.querySelector('.wb-meta').textContent, cls: b.className, disabled: b.disabled };
  }, name);

  console.log('\n--- item bar ammo (solo beacon) ---');

  // start: lobber ×4
  { const b = await barBtn('Llobber');
    if (b && /×4/.test(b.meta)) ok(`bar shows lobber ×4 at turn start ("${b.meta}")`);
    else bad(`lobber meta: ${JSON.stringify(b)}`);
  }
  await page.screenshot({ path: OUT + '00-bar.png' });

  // use lobber (aim=ap): select, then Space release fires it → meta drops to ×3
  await page.evaluate(() => { [...document.querySelectorAll('#weaponBar .wbtn')].find(x => (x.querySelector('.wb-name')?.textContent || '') === "Llobber").click(); });
  await sleep(200);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => { const b = [...document.querySelectorAll('#weaponBar .wbtn')].find(x => (x.querySelector('.wb-name')?.textContent || '') === "Llobber"); return b && /×3/.test(b.querySelector('.wb-meta').textContent); }, { timeout: 10000 });
  { const b = await barBtn("Llobber");
    if (b && /×3/.test(b.meta)) ok(`using lobber drops the meta to ×3 on the state echo ("${b.meta}")`);
    else bad(`lobber after use: ${JSON.stringify(b)}`);
  }
  await page.screenshot({ path: OUT + '01-after-use.png' });

  // exhaust proxMine (aim=self → USE button): 3 uses → ×0, out + disabled.
  // A deploy ENDS the turn (weapon resets to s1 on the next yourTurn), so
  // re-select the item button before each USE.
  await page.evaluate(() => { [...document.querySelectorAll('#weaponBar .wbtn')].find(x => (x.querySelector('.wb-name')?.textContent || '') === 'Proximity Mine').click(); });
  await sleep(200);
  for (let i = 0; i < 3; i++) {
    const used = await page.evaluate(() => {
      const item = [...document.querySelectorAll('#weaponBar .wbtn')].find(x => (x.querySelector('.wb-name')?.textContent || '') === 'Proximity Mine');
      if (item) item.click();            // re-select on this turn
      const use = [...document.querySelectorAll('#weaponBar .wbtn')].find(x => /USE/.test(x.innerHTML));
      if (!use) return false;
      use.click(); return true;
    });
    if (!used) { const dump = await page.evaluate(() => document.getElementById('weaponBar').innerHTML.slice(0,400)); bad(`USE button missing on use ${i + 1}: ${dump}`); break; }
    await sleep(400);
  }
  const pm = await barBtn('Proximity Mine');
  if (pm && /×0/.test(pm.meta) && pm.disabled && /\bout\b/.test(pm.cls))
    ok(`proxMine exhausted: ×0, "out" class, disabled ("${pm.meta}")`);
  else bad(`proxMine exhausted: ${JSON.stringify(pm)}`);
  await page.screenshot({ path: OUT + '02-out.png' });

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ ITEM-BAR: ${checks - fails}/${checks} checks passed` : `\n✅ ITEM-BAR: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);