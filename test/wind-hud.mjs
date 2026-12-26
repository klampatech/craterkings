// test/wind-hud.mjs — bead 88: browser proof of the wind gauge.
// The gauge math is bead 15's ({force, angle}, integer force, per-turn
// WIND_DRIFT step); this drives the real client in Chromium and proves the
// readout prints "Wind <force> @ <angle>°" ("Wind calm" under 1), the arrow
// rotates to -angle, and the force drifts one WIND_DRIFT step per turn —
// including the hurricane (force 25) feeding the next drift step.
//
// Wind messages are captured at the SOCKET level (every beginTurn broadcasts
// one, starting with the constructor's #1), so the drift index does not
// depend on when the game wrapper is installed.
//
// Usage: CK_URL=http://localhost:38xx CK_WEATHER_TEST=1 node test/wind-hud.mjs
import puppeteer from 'puppeteer-core';
import { WIND_DRIFT } from '../shared/data.js';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE_URL = process.env.CK_URL || 'http://localhost:3811';
const OUT = fileURLToPath(new URL('screenshots/v88/', import.meta.url));
mkdirSync(OUT, { recursive: true });

let checks = 0, fails = 0;
const ok = (m) => { checks++; console.log('  ✓ ' + m); };
const bad = (m) => { checks++; fails++; console.log('  ✗ ' + m); };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const clamp = (x) => Math.max(0, Math.min(25, x));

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

// capture the client's socket AND every message it receives, at socket level
await page.evaluateOnNewDocument(() => {
  const Real = window.WebSocket;
  window.__msgs = [];
  window.WebSocket = function (...a) {
    const ws = new Real(...a);
    window.__ws = ws;
    ws.addEventListener('message', (e) => { try { window.__msgs.push(JSON.parse(e.data)); } catch {} });
    return ws;
  };
  window.WebSocket.prototype = Real.prototype;
});

try {
  await page.goto(PAGE_URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)', { timeout: 8000 });
  await page.waitForFunction(() => window.__ws && window.__ws.readyState === 1, { timeout: 10000 });
  const send = (m) => page.evaluate((mm) => window.__ws.send(JSON.stringify(mm)), m);
  const windN = () => page.evaluate(() => window.__msgs.filter(m => m.t === 'wind').length);
  const windAt = (i) => page.evaluate((n) => window.__msgs.filter(m => m.t === 'wind')[n - 1].wind, i);

  await send({ t: 'setName', name: 'WindTester' });
  await send({ t: 'createRoom', room: { name: 'gauge', mode: 'beacon', size: 1, lives: 99, botLevel: 'veteran', world: 'cinder' } });
  await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });
  await send({ t: 'select', char: 'marlo', loadout: ['lobber', 'proxMine', 'fuseStick'] });
  await send({ t: 'startMatch' });
  await page.waitForSelector('#game:not(.hidden)', { timeout: 10000 });
  // beginTurn #1 (constructor) broadcasts wind before anything else; wait for it
  await page.waitForFunction(() => window.__msgs.some(m => m.t === 'wind'), { timeout: 10000 });
  await sleep(300);

  const label = () => page.evaluate(() => document.getElementById('windLabel').textContent);
  const arrow = () => page.evaluate(() => document.querySelector('#windArrowSvg path').getAttribute('transform') || '');

  console.log('\n--- wind gauge: readout, arrow rotation, per-turn drift (solo beacon) ---');

  // wind message i (1-based) accompanies beginTurn #i and carries D[i-1]
  const w0 = await windAt(1);
  const angle = w0.angle;
  const expLabel = (f) => (f < 1 ? 'Wind calm' : `Wind ${f} @ ${angle}\u00B0`);
  { const t = await arrow(); const l = await label();
    if (t.includes(`rotate(${-angle} 60 28)`) && l === expLabel(w0.force))
      ok(`turn 1: readout "${l}", arrow rotated -${angle}°, scale reflects force ${w0.force}`);
    else bad(`turn 1: readout "${l}" transform "${t}" (wind ${JSON.stringify(w0)})`);
  }
  await page.screenshot({ path: OUT + '00-initial.png' });

  // each subsequent beginTurn moves force one WIND_DRIFT step: msg i uses D[i-1]
  let prev = w0.force;
  let allOk = true, detail = '';
  for (let i = 1; i <= 6; i++) {
    await send({ t: 'pass' });
    await page.waitForFunction((n) => window.__msgs.filter(m => m.t === 'wind').length >= n, { timeout: 10000 }, i + 1);
    await sleep(150);
    const w = await windAt(i + 1);
    const exp = clamp(prev + WIND_DRIFT[i % WIND_DRIFT.length]);
    const l = await label();
    const t = await arrow();
    if (w.force !== exp || l !== expLabel(exp) || !t.includes(`rotate(${-angle} 60 28)`)) {
      allOk = false; detail += ` msg${i + 1}: got ${w.force}/"${l}" expected ${exp};`;
    }
    prev = w.force;
  }
  if (allOk) ok(`drift: 6 consecutive turns each moved force one WIND_DRIFT step and the readout/arrow followed (${prev} @ ${angle}°)`);
  else bad(`drift:${detail}`);
  await page.screenshot({ path: OUT + '01-drift.png' });

  // hurricane: force 25 on the state; the NEXT turn's drift steps from 25
  await send({ t: 'forceWeather', id: 'hurricane' });
  await send({ t: 'pass' });
  await page.waitForFunction(() => window.__ckGame.weather && window.__ckGame.weather.id === 'hurricane', { timeout: 10000 });
  await sleep(200);
  const hw = await page.evaluate(() => window.__ckGame.wind);
  if (hw.force === 25) ok(`hurricane turn: wind force 25 on the state`);
  else bad(`hurricane turn: force ${hw.force}`);
  await page.screenshot({ path: OUT + '02-hurricane.png' });
  await send({ t: 'pass' });
  await page.waitForFunction((n) => window.__msgs.filter(m => m.t === "wind").length >= n, { timeout: 10000 }, 9);
  await sleep(150);
  const w7 = await windAt(9);
  const exp7 = clamp(25 + WIND_DRIFT[0]);
  const l7 = await label();
  if (w7.force === exp7 && l7 === expLabel(exp7)) ok(`next turn: drift steps from the hurricane's 25 → "${l7}"`);
  else bad(`next turn: got ${w7.force}/"${l7}" expected ${exp7}`);

  if (pageErrors.length === 0) ok('no page errors');
  else bad(`page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
} finally {
  await browser.close();
}

console.log(fails ? `\n❌ WIND-HUD: ${checks - fails}/${checks} checks passed` : `\n✅ WIND-HUD: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);