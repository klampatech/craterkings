// Bead 01b — fighter-select dossier: derived stat ratings + all-twelve completeness/render.
// Usage: CK_URL=http://localhost:3801 node test/select-dossier.mjs
import puppeteer from 'puppeteer-core';
import { CHARACTERS, MATCHUPS, statWord } from '../shared/data.js';

const BASE = process.env.CK_URL || 'http://localhost:3801';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let fail = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✓ ' : '  ✗ ') + msg); if (!cond) fail++; };

// --- data completeness + derived ratings (node side) ---
const R = Object.values(CHARACTERS);
console.log('== data completeness ==');
for (const c of R) ok(!!MATCHUPS[c.id] && !!MATCHUPS[c.id].strong && !!MATCHUPS[c.id].watch, `${c.id} has strong/watch`);
const m = CHARACTERS.mirelle;
const hp = R.map(c => c.hp), dl = R.map(c => c.baseDelay), st = R.map(c => c.stamina);
const maxTotal = Math.max(...R.map(c => c.hp + c.shield));
const dMin = Math.min(...dl), dMax = Math.max(...dl), best = Math.max(...st);
console.log('== derived ratings (Mirelle) ==');
ok(statWord(m.hp, hp) === 'Below average', `toughness word = ${statWord(m.hp, hp)}`);
ok(statWord(m.baseDelay, dl) === 'Average', `turn-speed word = ${statWord(m.baseDelay, dl)}`);
ok((m.stamina / best) >= 0.75, `mobility word = High (ratio ${(m.stamina / best).toFixed(2)})`);
console.log('== derived bar fractions (Mirelle) ==');
ok(Math.round((m.hp + m.shield) / maxTotal * 100) === Math.round(980 / 1300 * 100), `toughness bar ${Math.round((m.hp + m.shield) / maxTotal * 100)}%`);
ok(Math.round((m.baseDelay - dMin) / (dMax - dMin) * 100) === 50, `turn-speed bar ${Math.round((m.baseDelay - dMin) / (dMax - dMin) * 100)}%`);
ok(Math.round(m.stamina / best * 100) === Math.round(5 / 6 * 100), `mobility bar ${Math.round(m.stamina / best * 100)}%`);

// --- render: drive to select, click each of the 12, assert the dossier DOM ---
console.log('== render all twelve ==');
const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: 'new', args: ['--no-sandbox', '--disable-gpu'], defaultViewport: { width: 1280, height: 720 } });
const page = await browser.newPage();
page.on('pageerror', e => { console.log('PAGEERROR', String(e).slice(0, 120)); fail++; });
try {
  await page.goto(BASE, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.waitForSelector('#title:not(.hidden)');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)');
  await page.click('#btnPractice');
  await page.waitForSelector('#room:not(.hidden)');
  await sleep(400);
  await page.evaluate(() => { const b = [...document.querySelectorAll('.tc-action')].find(x => /Choose fighter|Change fighter/.test(x.textContent)); if (b) b.click(); });
  await page.waitForSelector('#select:not(.hidden)');
  await sleep(300);
  const ids = Object.keys(CHARACTERS);
  for (const id of ids) {
    // the grid renders Object.values(CHARACTERS) in order; click by index
    const idx = ids.indexOf(id);
    await page.evaluate((i) => { const c = document.querySelectorAll('.char-card')[i]; if (c) c.click(); }, idx);
    await sleep(120);
    const d = await page.evaluate(() => {
      const el = document.getElementById('charDetail');
      return {
        pills: el.querySelectorAll('.dt-tags .pill').length,
        stats: el.querySelectorAll('.dt-stat').length,
        match: el.querySelectorAll('.dt-match > div').length,
        boxes: el.querySelectorAll('.dt-box').length,
        pick: !!el.querySelector('#btnPickChar'),
        name: (el.querySelector('.dt-id h2') || {}).textContent || '',
      };
    });
    ok(d.pills === 3 && d.stats === 3 && d.match === 2 && d.boxes === 2 && d.pick, `${id} dossier renders (pills=${d.pills} stats=${d.stats} match=${d.match} boxes=${d.boxes} pick=${d.pick})`);
  }
} catch (e) { console.log('ERR', String(e).slice(0, 200)); fail++; }
await browser.close();
console.log(fail === 0 ? '\n✅ DOSSIER OK' : `\n❌ ${fail} FAILURES`);
process.exit(fail === 0 ? 0 : 1);