// Full browser playthrough: every character × every power.
// Per character two valid 6-item loadouts are used so ALL 10 pool items get fired,
// plus s1, s2 and the character's Super Shot. Flags: page errors, replay stalls,
// turn stalls, items that fail to fire, server rejections.
// Usage: node test/playthrough.js        (full run, ~20-30 min)
//        PT_CHAR=mirelle node test/playthrough.js   (one character)
import puppeteer from 'puppeteer-core';
import { CHARACTERS, ITEMS } from '../shared/data.js';

const URL = process.env.CK_URL || 'http://localhost:3702';
const CHAR_IDS = process.env.PT_CHAR ? [process.env.PT_CHAR] : Object.keys(CHARACTERS);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium', headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1400,800'],
  defaultViewport: { width: 1400, height: 800 },
});

const report = { pageErrors: [], stalls: [], rejects: [], fired: 0, itemsCovered: 0, byChar: {} };
const log = (...a) => console.log(...a);

let page = await browser.newPage();
page.on('pageerror', e => report.pageErrors.push(String(e).slice(0, 200)));
page.on('console', m => { if (m.type() === 'error') report.pageErrors.push('console: ' + m.text().slice(0, 160)); });
const g = (fn, ...a) => page.evaluate(fn, ...a);

// N valid loadouts (each exactly 6 unique items, max 1 ultimate) whose union covers the pool.
// N = max(2, number of ultimates) since each loadout can hold only one ultimate.
function pickLoadouts(pool) {
  const n = pool.length;
  const isUlt = (i) => !!ITEMS[pool[i]].ultimate;
  const ults = [], non = [];
  for (let i = 0; i < n; i++) (isUlt(i) ? ults : non).push(i);
  const N = Math.max(2, ults.length);
  const L = Array.from({ length: N }, () => []);
  ults.forEach((i, k) => L[k].push(i)); // each ultimate in its own loadout
  non.forEach((i) => { // distribute non-ultimates to the least-full loadout (<6)
    let best = -1;
    for (let j = 0; j < N; j++) if (L[j].length < 6 && (best < 0 || L[j].length < L[best])) best = j;
    if (best >= 0) L[best].push(i);
  });
  const hasUlt = (arr) => arr.some(isUlt);
  for (const arr of L) { // pad to 6 with unique non-conflicting items
    for (let i = 0; i < n && arr.length < 6; i++) {
      if (arr.includes(i)) continue;
      if (isUlt(i) && hasUlt(arr)) continue;
      arr.push(i);
    }
  }
  return L.filter(arr => arr.length === 6 && new Set(arr).size === 6 && arr.filter(isUlt).length <= 1);
}

async function startMatch(charId, indices) {
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.keyboard.press('Enter'); // dismiss the title screen
  await page.waitForSelector('#menu:not(.hidden)');
  await page.type('#nameInput', 'PT_' + charId.slice(0, 4));
  await page.select('#quickSize', '1');
  await page.click('#btnPractice');
  await page.waitForSelector('#room:not(.hidden)', { timeout: 10000 });
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('.tc-action')].find(b => /Choose fighter|Change fighter/.test(b.textContent));
    if (btn) btn.click();
  });
  await page.waitForSelector('#select:not(.hidden)');
  await page.evaluate((id) => {
    const card = [...document.querySelectorAll('.char-card')].find(c => c.textContent.toLowerCase().includes(id.slice(0, 5)));
    if (card) card.click();
  }, charId);
  await page.click('#btnPickChar');
  await page.waitForSelector('#loadout:not(.hidden)');
  // click the exact pool items by index
  const selected = await page.evaluate((idxs) => {
    const items = [...document.querySelectorAll('.pool-item')];
    for (const i of idxs) { const el = items[i]; if (el) el.click(); }
    return document.querySelectorAll('.pool-item.packed').length;
  }, indices);
  if (selected !== 6) log(`   ⚠ ${charId}: only ${selected}/6 loadout items selected`);
  await page.click('#btnSubmitLoadout');
  await page.waitForSelector('#game:not(.hidden)', { timeout: 15000 });
  await sleep(1000);
  return indices.map(i => CHARACTERS[charId].pool[i]);
}

async function waitMyTurn(timeout = 25000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const s = await g(() => { const G = window.__ckGame; return G ? { myTurn: G.myTurn, playing: G.playing, over: G.over } : null; });
    if (!s) return null;
    if (s.over) return 'over';
    if (s.myTurn && !s.playing) return s;
    await sleep(200);
  }
  return 'TIMEOUT';
}

async function fireAndVerify(charId, tag, spec) {
  // ensure it's our turn before firing
  const turn = await waitMyTurn();
  if (turn === 'TIMEOUT') { report.stalls.push(`${charId}/${tag}: never got a turn to fire`); return; }
  if (turn === 'over') return;

  const fireRes = await g((spec) => {
    const G = window.__ckGame; if (!G) return 'nogame';
    try {
      if (spec.kind === 'item') {
        G.mouseWorld = { x: spec.tx ?? 700, y: spec.ty ?? 350 }; // point items read mouseWorld
        G.weapon = 'i:' + spec.item;
        G.aimAngle = spec.angle ?? 0.7; G.power = spec.power ?? 70;
        G.fireShot();
      } else {
        G.weapon = spec.kind === 'ss' ? 'ss' : spec.kind;
        G.aimAngle = spec.angle ?? 0.7; G.power = spec.power ?? 65;
        G.fireShot();
      }
      return 'sent';
    } catch (e) { return 'THREW:' + e.message; }
  }, spec);
  if (fireRes !== 'sent') { report.stalls.push(`${charId}/${tag}: fire ${fireRes}`); return; }
  report.fired++;

  // replay must finish
  let replayEnded = false;
  const r0 = Date.now();
  while (Date.now() - r0 < 14000) {
    const s = await g(() => { const G = window.__ckGame; return G ? { playing: G.playing, over: G.over } : null; });
    if (!s || s.over || !s.playing) { replayEnded = true; break; }
    await sleep(150);
  }
  if (!replayEnded) report.stalls.push(`${charId}/${tag}: REPLAY STALL (playing >14s)`);

  // turn must come back to us
  const nxt = await waitMyTurn(28000);
  if (nxt === 'TIMEOUT') report.stalls.push(`${charId}/${tag}: TURN STALL (no turn in 28s)`);

  const rej = await g(() => { const t = document.querySelector('.ck-toast'); return t && !t.classList.contains('hidden') ? t.textContent : ''; });
  if (rej) report.rejects.push(`${charId}/${tag}: ${rej}`);
}

for (const charId of CHAR_IDS) {
  const pool = CHARACTERS[charId].pool;
  const loadouts = pickLoadouts(pool);
  log(`\n=== ${charId} === (${loadouts.length} loadouts)`);
  try {
    const tested = new Set();
    for (let li = 0; li < loadouts.length; li++) {
      const loaded = await startMatch(charId, loadouts[li]);
      if (li === 0) {
        await fireAndVerify(charId, 's1', { kind: 'shot', angle: 0.7, power: 60 });
        await fireAndVerify(charId, 's2', { kind: 'shot', angle: 0.9, power: 75 });
        await fireAndVerify(charId, 'ss', { kind: 'ss', angle: 0.8, power: 70 });
      }
      for (const itemId of loaded) {
        if (tested.has(itemId)) continue;
        await fireAndVerify(charId, itemId, { kind: 'item', item: itemId, tx: 700, ty: 350, angle: 0.7, power: 70 });
        tested.add(itemId);
        report.itemsCovered++;
      }
    }
    report.byChar[charId] = `ok (${tested.size}/${pool.length} items)`;
    log(`   ${charId}: done — covered ${tested.size}/${pool.length} items`);
  } catch (e) {
    report.byChar[charId] = 'ERROR: ' + e.message;
    report.stalls.push(`${charId}: MATCH ERROR ${e.message}`);
  }
}

log('\n================ PLAYTHROUGH REPORT ================');
log(`Actions fired OK: ${report.fired} · item-fires: ${report.itemsCovered}`);
log(`Page errors: ${report.pageErrors.length}`);
report.pageErrors.slice(0, 10).forEach(e => log('   ⚠ ' + e));
log(`Stalls: ${report.stalls.length}`);
report.stalls.slice(0, 40).forEach(s => log('   ⏱ ' + s));
log(`Server rejections: ${report.rejects.length}`);
report.rejects.slice(0, 15).forEach(s => log('   ✗ ' + s));
log('Per-char:', JSON.stringify(report.byChar));
const bad = report.pageErrors.length + report.stalls.length + report.rejects.length;
log(bad === 0 ? '\n✅ PLAYTHROUGH CLEAN' : `\n❌ PLAYTHROUGH FOUND ${bad} ISSUE(S)`);
await browser.close();
process.exit(bad === 0 ? 0 : 1);
