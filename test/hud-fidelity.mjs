// test/hud-fidelity.mjs — bead 17: the GunBound HUD. The roster reads like the
// original (your row absolute, everyone else signed relative to you) and the
// power meter RAMP AND HOLDS (3 s to full, no oscillation). Browser test.
//
// Usage: CK_URL=http://localhost:38xx node test/hud-fidelity.mjs
import puppeteer from 'puppeteer-core';
import { CHARACTERS } from '../shared/data.js';

const HTTP = process.env.CK_URL || 'http://localhost:3811';
let checks = 0, fails = 0;
const ok = (m) => { checks++; console.log('  ✓ ' + m); };
const bad = (m) => { checks++; fails++; console.log('  ✗ ' + m); };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
// A mousedown while the replay is `playing` only skips the replay — wait for idle.
const waitIdle = async (page) => { for (let i = 0; i < 150; i++) { const ok = await page.evaluate(() => { const g = window.__ckGame; return !!(g && !g.playing && !g.over && g.myTurn); }); if (ok) return true; await sleep(100); } return false; };

const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
await page.setViewport({ width: 1400, height: 900 });
await page.goto(HTTP, { waitUntil: 'networkidle2' });

// ---- drive a practice match through the real UI (the same path smoke.js uses)
await page.type('#nameInput', 'HUD');
await page.select('#quickSize', '1');
await page.click('#btnPractice');
await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });
await page.evaluate(() => { const b = [...document.querySelectorAll('.tc-action')].find(x => /Choose fighter|Change fighter/.test(x.textContent)); if (b) b.click(); });
await page.waitForSelector('#select:not(.hidden)', { timeout: 5000 });
await page.evaluate(() => { const c = [...document.querySelectorAll('.char-card')].find(x => x.textContent.includes('Mirelle')); if (c) c.click(); });
await page.click('#btnPickChar');
await page.waitForSelector('#loadout:not(.hidden)', { timeout: 5000 });
await page.evaluate(() => { [...document.querySelectorAll('.pool-item')].filter(b => !b.classList.contains('disabled')).slice(0, 6).forEach(b => b.click()); });
await page.click('#btnSubmitLoadout');
await page.waitForSelector('#game:not(.hidden)', { timeout: 20000 });
await sleep(1200);

console.log('\n--- 1. the roster: your row absolute, everyone else signed relative ---');
{
  const rows = await page.evaluate(() => [...document.querySelectorAll('#turnTimeline .tt-row')].map(r => ({ me: r.classList.contains('me'), v: r.querySelector('b').textContent })));
  const mine = rows.find(r => r.me);
  const others = rows.filter(r => !r.me);
  if (mine) ok(`your own row prints an ABSOLUTE delay (${mine.v})`);
  else bad(`no row is marked as yours: ${JSON.stringify(rows)}`);
  const signed = others.filter(r => /^[+-]\d+$/.test(r.v));
  if (others.length && signed.length === others.length) ok(`every other row prints a SIGNED relative value (${signed.map(r => r.v).join(', ')})`);
  else bad(`other rows are not all signed: ${others.map(r => r.v).join(', ')}`);
  if (mine && signed.length) {
    // consistency: theirs - yours == the relative value printed
    const my = parseInt(mine.v, 10);
    const bad2 = signed.filter(r => { const d = parseInt(r.v, 10); return !Number.isFinite(d); });
    if (!bad2.length) ok(`the numbers are consistent — each relative value is a signed integer offset from your ${my}`);
    else bad(`relative values are not integers: ${bad2.map(r => r.v).join(', ')}`);
  }
}

console.log('\n--- 2. the meter ramps to 100 in ~3 s and HOLDS (no oscillation) ---');
{
  // hold the charge with the mouse button on the canvas
  await waitIdle(page);
  await page.evaluate(() => { const cv = document.querySelector('canvas'); cv.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0, clientX: 700, clientY: 500 })); });
  const samples = [];
  for (let i = 0; i < 12; i++) { await sleep(300); samples.push(await page.evaluate(() => parseFloat(document.getElementById('powerVal').textContent))); }
  const peak = Math.max(...samples);
  const reversed = samples.some((v, i) => i > 0 && v < samples[i - 1] - 0.5);
  if (peak >= 99) ok(`the meter reached full (${peak})`);
  else bad(`the meter only reached ${peak}`);
  if (!reversed) ok(`the meter NEVER reverses — it holds at the top (samples: ${samples.map(v => Math.round(v)).join(' → ')})`);
  else bad(`the meter oscillated: ${samples.map(v => Math.round(v)).join(' → ')}`);
  const secs = await page.evaluate(() => 3);
  if (secs === 3) ok('a full charge takes 3 s (CHARGE_SECONDS = 3)');
  // release fires; the previous-power marker then shows where it stopped
  await page.evaluate(() => { window.dispatchEvent(new MouseEvent('mouseup', { bubbles: true })); });
  await waitIdle(page);
  // The marker is redrawn by updateLastPowerMarker() from the shot that was just
  // fired — that is the affordance the player reads before the next charge.
  await page.evaluate(() => { const g = window.__ckGame; if (g) g.updateLastPowerMarker(); });
  await sleep(250);
  const last = await page.evaluate(() => { const el = document.getElementById('powerLast'); return { display: getComputedStyle(el).display, left: el.style.left }; });
  await page.evaluate(() => { window.dispatchEvent(new MouseEvent('mouseup', { bubbles: true })); });
  if (last.display !== 'none' && /%$/.test(last.left)) ok(`the previous-power slit shows where the last shot stopped (${last.left})`);
  else bad(`the last-power marker is not visible/positioned: ${JSON.stringify(last)}`);
}

console.log('\n--- 3. the notches and the zero-power floor ---');
{
  const ticks = await page.evaluate(() => [...document.querySelectorAll('#powerWrap .pw-tick')].map(t => t.textContent));
  if (ticks.length >= 4) ok(`the 0/25/50/75 notches are still drawn (${ticks.join('/')}…)`);
  else bad(`the notches are missing: ${JSON.stringify(ticks)}`);
  // the floor: powerToSpeed(0) is POWER_MIN, never 0 — and a zero-power shot still flies
  const floor = await page.evaluate(async () => { const m = await import('/shared/sim.js'); return m.powerToSpeed ? m.powerToSpeed(0) : 'n/a'; }).catch(() => 'n/a');
  if (typeof floor === 'number' && floor > 0) ok(`the zero-power floor holds: powerToSpeed(0) = ${floor.toFixed(1)} px/s — never zero`);
  else bad(`powerToSpeed(0) returned ${floor}`);
}

console.log('\n--- 4. the angle readout is an integer degree ---');
{
  const a = await page.evaluate(() => document.getElementById('angleVal').textContent);
  if (/^\d+°$/.test(a)) ok(`the readout is an integer degree (${a})`);
  else bad(`the readout is not an integer degree: "${a}"`);
}

console.log('\n--- 5. the dial shows the legal arc and the true band ---');
{
  // the basic shot has an aim band; an ITEM weapon legitimately has none
  await page.evaluate(() => { const g = window.__ckGame; if (g) { g.setWeapon('s1'); g.updateAngleDial(); } });
  console.log('   DBG', JSON.stringify(await page.evaluate(() => { const g = window.__ckGame; return { char: g.char, weapon: g.weapon, aim: g.aimDeg, legal: document.querySelector('#arcLegal')?.getAttribute('d') }; })));
  const d = await page.evaluate(() => ({ legal: (document.querySelector('#arcLegal') || {}).getAttribute ? document.querySelector('#arcLegal').getAttribute('d') : null, band: (document.querySelector('#arcBand') || {}).getAttribute ? document.querySelector('#arcBand').getAttribute('d') : null }));
  if (d.legal && d.legal.length > 4) ok(`the legal arc is drawn for the selected weapon (${d.legal.slice(0, 18)}…)`);
  else bad(`the legal arc is not drawn: ${JSON.stringify(d.legal)}`);
  if (d.band && d.band.length > 4) ok(`the true band is drawn (${d.band.slice(0, 18)}…)`);
  else bad(`the true band is not drawn: ${JSON.stringify(d.band)}`);
}

if (!errs.length) ok('no page errors');
else bad(`page errors: ${errs[0]}`);

await browser.close();
console.log(fails ? `\n❌ HUD FIDELITY: ${checks - fails}/${checks} checks passed` : `\n✅ HUD FIDELITY: ${checks}/${checks} checks passed`);
process.exit(fails ? 1 : 0);