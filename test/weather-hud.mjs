// test/weather-hud.mjs — bead 87: browser proof of the weather HUD.
// The wire rules are asserted by test/weather.mjs; this drives the real
// client in Chromium and proves #weatherLabel renders "<icon> <name>" per
// weather id, toggles the .on class, and Item Lock greys the item bar — on
// the actor's own turn in a solo BEACON room (every beginTurn() is ours, so
// the greyed bar is the LOCK, not a lost turn). Screenshots land in
// test/screenshots/v87/ and are looked at with own vision.
//
// Usage: CK_URL=http://localhost:38xx CK_WEATHER_TEST=1 node test/weather-hud.mjs
import puppeteer from 'puppeteer-core';
import { WEATHER } from '../shared/data.js';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v87/', import.meta.url));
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

// capture the client's WebSocket so we can drive the test-only forceWeather
// hook over the same connection the client renders from
await page.evaluateOnNewDocument(() => {
  const Real = window.WebSocket;
  window.WebSocket = function (...a) { const ws = new Real(...a); window.__ws = ws; return ws; };
  window.WebSocket.prototype = Real.prototype;
});

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  // dismiss the title screen so the lobby flow is live (onRoom only shows
  // #room from a lobby screen)
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  // wait for the client's socket
  await page.waitForFunction(() => window.__ws && window.__ws.readyState === 1, { timeout: 10000 });
  const send = (m) => page.evaluate((mm) => window.__ws.send(JSON.stringify(mm)), m);

  // drive the protocol directly (the UI clicks only send these messages)
  await send({ t: 'setName', name: 'HudTester' });
  await send({ t: 'createRoom', room: { name: 'hud', mode: 'beacon', size: 1, lives: 99, botLevel: 'veteran', world: 'cinder' } });
  await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });
  await send({ t: 'select', char: 'marlo', loadout: ['lobber', 'proxMine', 'fuseStick'] });
  await send({ t: 'startMatch' });
  await page.waitForSelector('#game:not(.hidden)', { timeout: 10000 });
  await sleep(400);


  // force a weather and wait for the client to render it
  const force = async (id) => {
    await send({ t: 'forceWeather', id: id || 'none' });
    await send({ t: 'pass' });
    await page.waitForFunction((want) => {
      const g = window.__ckGame;
      if (!g) return false;
      return want === null ? g.weather === null : (g.weather && g.weather.id === want);
    }, { timeout: 10000, polling: 100 }, id === 'none' ? null : id);
    await sleep(150);
  };
  const label = () => page.evaluate(() => {
    const el = document.getElementById('weatherLabel');
    return { text: el.textContent, on: el.classList.contains('on') };
  });
  const itemBtns = () => page.evaluate(() => [...document.querySelectorAll('#weaponBar .wbtn')]
    .filter(b => (b.querySelector('.wb-meta')?.textContent || '').startsWith('×'))
    .map(b => ({ name: b.querySelector('.wb-name').textContent, disabled: b.disabled })));
  const shotBtnsEnabled = () => page.evaluate(() => {
    const bs = [...document.querySelectorAll('#weaponBar .wbtn')].filter(b => /Shot \d/.test(b.querySelector('.wb-name')?.textContent || ''));
    return bs.length > 0 && bs.every(b => !b.disabled);
  });

  console.log('\n--- weather HUD: label per event, Item Lock greyed bar (solo beacon, own turn) ---');

  // baseline: no weather
  await force('none');
  { const l = await label();
    if (l.text === 'No weather' && !l.on) ok(`no-weather turn: label reads "No weather", .on off`);
    else bad(`no-weather label: "${l.text}" on=${l.on}`);
    const ib = await itemBtns();
    if (ib.length === 3 && ib.every(b => !b.disabled)) ok(`no-weather turn: all 3 item buttons enabled`);
    else bad(`no-weather item bar: ${JSON.stringify(ib)}`);
  }
  await page.screenshot({ path: OUT + '00-no-weather.png' });

  for (const id of ['moon', 'windChange', 'hurricane', 'thunder', 'force']) {
    await force(id);
    const w = WEATHER[id];
    const l = await label();
    if (l.text === `${w.icon} ${w.name}` && l.on) ok(`${id}: label reads "${l.text}", .on on`);
    else bad(`${id}: label "${l.text}" on=${l.on} (expected "${w.icon} ${w.name}")`);
    const ib = await itemBtns();
    if (ib.every(b => !b.disabled)) ok(`${id}: item bar not greyed`);
    else bad(`${id}: item bar greyed without a lock: ${JSON.stringify(ib)}`);
    await page.screenshot({ path: OUT + `01-${id}.png` });
  }

  // Item Lock: the bar greys ON OUR OWN TURN (shots stay enabled — it is the
  // lock, not a lost turn)
  await force('itemLock');
  { const l = await label(); const w = WEATHER.itemLock;
    if (l.text === `${w.icon} ${w.name}` && l.on) ok(`itemLock: label reads "${l.text}", .on on`);
    else bad(`itemLock: label "${l.text}"`);
    const ib = await itemBtns();
    const shotsOk = await shotBtnsEnabled();
    if (ib.length === 3 && ib.every(b => b.disabled) && shotsOk) ok(`itemLock: all 3 item buttons DISABLED while shots stay enabled (the lock, not the turn)`);
    else bad(`itemLock: items=${JSON.stringify(ib)} shotsEnabled=${shotsOk}`);
    await page.screenshot({ path: OUT + '02-itemlock.png' });
  }

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ WEATHER-HUD: ${checks - fails}/${checks} checks passed` : `\n✅ WEATHER-HUD: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);