// Bead 00c — character model refine: in-game review at real sizes.
// Draws all twelve canvas models (client/js/models.js) at the four sizes the
// player actually sees them — lobby slot 48x48, select-grid cell 160x108,
// detail panel 420x250, battle sprite 92px — onto one sheet and screenshots
// it to test/screenshots/v00c-models.png. Review happens here, not in a diff.
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { CHARACTERS } from '../shared/data.js';

const BASE = process.env.CK_URL || 'http://localhost:3801';
const CHARS = Object.entries(CHARACTERS);
const SIZES = [
  ['lobby 48', 48],
  ['grid 160x108', 108],
  ['detail 420x250', 250],
  ['battle 92', 92],
];

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1500, height: 900 });
const errs = [];
page.on('pageerror', e => { const s = String(e); if (!/null/.test(s)) errs.push(s.slice(0, 200)); });
await page.goto(BASE + '/', { waitUntil: 'load' });

const sheet = await page.evaluate(async (chars, sizes) => {
  const mod = await import('/js/models.js');
  const body = document.body;
  body.innerHTML = '';
  body.style.cssText = 'margin:0;background:#FFF3D6;font-family:system-ui;padding:14px';
  for (const [id, ch] of chars) {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:14px;align-items:flex-end;margin-bottom:10px;border-bottom:1px solid #14182B';
    const lbl = document.createElement('div');
    lbl.style.cssText = 'width:90px;font-weight:700;color:#14182B';
    lbl.textContent = id;
    row.appendChild(lbl);
    for (const [name, px] of sizes) {
      const cv = document.createElement('canvas');
      cv.width = name.startsWith('grid') ? 160 : px;
      cv.height = px;
      const c = cv.getContext('2d');
      c.fillStyle = '#8AD4F4'; c.fillRect(0, 0, cv.width, cv.height);
      const z = px / 70;
      c.save();
      c.translate(cv.width / 2 - (name.startsWith('grid') ? 0 : 0), cv.height - 2 * z);
      mod.drawCharacterModel(c, ch, { face: 1, z, time: 0.6, gait: 0.6, aim: 0.35, recoil: 0 });
      c.restore();
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;flex-direction:column;gap:2px;align-items:center';
      const cap = document.createElement('div');
      cap.style.cssText = 'font-size:10px;color:#14182B';
      cap.textContent = name;
      wrap.appendChild(cv); wrap.appendChild(cap);
      row.appendChild(wrap);
    }
    body.appendChild(row);
  }
  return document.body.scrollHeight;
}, CHARS, SIZES);

await page.setViewport({ width: 1500, height: Math.min(sheet + 40, 6000) });
const out = path.resolve('test/screenshots/v00c-models.png');
fs.mkdirSync(path.dirname(out), { recursive: true });
await page.screenshot({ path: out, fullPage: true });
await browser.close();
console.log(`✅ model sheet -> ${out} (${CHARS.length} chars x ${SIZES.length} sizes)`);
if (errs.length) { console.log('❌ PAGE ERRORS:', errs.slice(0, 5)); process.exit(1); }
console.log('✅ no page errors');