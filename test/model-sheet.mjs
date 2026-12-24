// Bead 08 — character model contact sheet + portrait/card regeneration.
//
// Renders all twelve models (idle, two aim angles, mid-recoil, rider proof),
// asserts every model has a unique draw signature, regenerates the lobby /
// fighter-select portraits and cards FROM the new models, and writes the
// contact sheet to test/screenshots/v3/14-character-models.png.
//
// Usage: PORT=3801 node server/server.js &  CK_URL=http://localhost:3801 node test/model-sheet.mjs
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.CK_URL || 'http://localhost:3801';
const OUT = new URL('./screenshots/v3/', import.meta.url).pathname;
const GEN = new URL('../client/assets/gen/', import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium', headless: 'new',
  args: ['--no-sandbox', '--disable-gpu'],
  defaultViewport: { width: 1500, height: 1000 },
});
const page = await browser.newPage();
const pageErrors = [];
page.on('pageerror', e => { pageErrors.push(String(e)); console.log('PAGEERROR', String(e).slice(0, 200)); });
await page.goto(BASE, { waitUntil: 'networkidle0', timeout: 20000 });

const result = await page.evaluate(async () => {
  const { CHARACTERS } = await import('/shared/data.js');
  const { drawCharacterModel } = await import('/js/models.js');
  const ids = Object.keys(CHARACTERS);
  const out = { ids, sigs: {}, portraits: [], sheet: [] };

  const make = (w, h, z, o) => {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const c = cv.getContext('2d');
    c.save();
    c.translate(w / 2, h * 0.92);
    drawCharacterModel(c, CHARACTERS[o.id], { face: o.face ?? 1, z, time: o.time ?? 1.35, gait: o.gait ?? 0, aim: o.aim ?? 0, recoil: o.recoil ?? 0, rider: o.rider !== false });
    c.restore();
    return cv;
  };

  // --- uniqueness: pixel signature of each idle model must differ ---
  const sig = (cv) => {
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    let h = 5381;
    for (let i = 0; i < d.length; i += 97) h = ((h * 33) ^ (d[i] + i)) >>> 0;
    return h.toString(16);
  };
  const seen = new Map();
  for (const id of ids) {
    const s = sig(make(160, 108, 1.25, { id }));
    out.sigs[id] = s;
    if (seen.has(s)) out.dup = [seen.get(s), id];
    seen.set(s, id);
  }

  // --- sheet rows: idle | aim 35° | mid-recoil | rider proof (420x250) ---
  for (const id of ids) {
    const ch = CHARACTERS[id];
    out.sheet.push({
      id, name: ch.name, shape: ch.shape,
      mount: ch.mount,
      idle: make(160, 108, 1.25, { id }).toDataURL(),
      aim: make(160, 108, 1.25, { id, gait: 1, aim: 0.61 }).toDataURL(),
      recoil: make(160, 108, 1.25, { id, gait: 1, aim: 0.61, recoil: 0.85 }).toDataURL(),
      proof: make(420, 250, 2.1, { id, gait: 1, aim: 0.35 }).toDataURL(),
    });
  }

  // --- portraits + cards regenerated FROM the models (420x250 detail size) ---
  for (const id of ids) {
    const ch = CHARACTERS[id];
    const cv = document.createElement('canvas');
    cv.width = 420; cv.height = 250;
    const c = cv.getContext('2d');
    const g = c.createLinearGradient(0, 0, 0, 250);
    g.addColorStop(0, ch.palette.d); g.addColorStop(1, ch.palette.b);
    c.fillStyle = g; c.fillRect(0, 0, 420, 250);
    c.save();
    c.translate(210, 235);
    drawCharacterModel(c, ch, { face: 1, z: 2.4, time: 1.35, gait: 0.35, aim: 0.5, recoil: 0, rider: true });
    c.restore();
    out.portraits.push({ id, jpeg: cv.toDataURL('image/jpeg', 0.92) });
  }
  return out;
});

if (result.dup) { console.error('FAIL: duplicate draw signature:', result.dup); process.exitCode = 1; }
else console.log(`✅ 12 unique draw signatures:`, Object.values(result.sigs).join(' '));

// write portraits + cards
for (const p of result.portraits) {
  const b64 = p.jpeg.split(',')[1];
  const buf = Buffer.from(b64, 'base64');
  fs.writeFileSync(path.join(GEN, 'portraits', `${p.id}_ref_001.jpg`), buf);
  fs.writeFileSync(path.join(GEN, 'cards', `${p.id}_ref_001.jpg`), buf);
  console.log('  🖼 regenerated', `${p.id}_ref_001.jpg`, `${(buf.length / 1024).toFixed(1)}KB`);
}

// --- build the contact sheet DOM and screenshot it ---
await page.evaluate((sheet) => {
  document.documentElement.style.cssText = 'height:auto;overflow:visible';
  document.body.innerHTML = '';
  document.body.style.cssText = 'margin:0;background:#14182B;font-family:sans-serif;height:auto;overflow:visible';
  const wrap = document.createElement('div');
  wrap.id = 'sheetwrap';
  wrap.style.cssText = 'display:inline-block;padding:18px;background:#14182B';
  const head = document.createElement('div');
  head.style.cssText = 'display:flex;gap:10px;align-items:flex-end;padding-bottom:8px';
  ['MODEL', 'IDLE', 'AIM 35° (moving)', 'MID-RECOIL', 'RIDER PROOF (420×250)'].forEach((h, i) => {
    const d = document.createElement('div');
    d.textContent = h;
    d.style.cssText = (i === 0 ? 'width:230px;' : '') + 'color:#FFC53D;font-size:13px;font-weight:700;letter-spacing:.06em';
    head.appendChild(d);
  });
  wrap.appendChild(head);
  for (const row of sheet) {
    const r = document.createElement('div');
    r.style.cssText = 'display:flex;gap:10px;align-items:center;padding:5px 0';
    const name = document.createElement('div');
    name.style.cssText = 'width:230px';
    name.innerHTML = `<b style="color:#fff;font-size:14px">${row.name}</b><br><span style="color:#8b93a8;font-size:10px">shape: ${row.shape} · mount: x${row.mount.x} y${row.mount.y} face ${row.mount.face} · front: ${row.mount.front.join(', ')}</span>`;
    r.appendChild(name);
    for (const [src, w, h] of [[row.idle, 160, 108], [row.aim, 160, 108], [row.recoil, 160, 108], [row.proof, 420, 250]]) {
      const cell = document.createElement('div');
      cell.style.cssText = `width:${w}px;height:${h}px;background:linear-gradient(#2a3050,#1b2036);border:2px solid #FFC53D;border-radius:8px;overflow:hidden;flex:none`;
      const img = document.createElement('img');
      img.src = src; img.style.cssText = 'width:100%;height:100%;object-fit:contain';
      cell.appendChild(img);
      r.appendChild(cell);
    }
    wrap.appendChild(r);
  }
  document.body.appendChild(wrap);
}, result.sheet);
await new Promise(r => setTimeout(r, 700));
const el = await page.$('#sheetwrap');
await el.screenshot({ path: OUT + '14-character-models.png' });
console.log('  📸 wrote', OUT + '14-character-models.png');
await browser.close();
if (pageErrors.length) { console.error('FAIL: page errors:', pageErrors); process.exitCode = 1; }
else console.log('✅ model-sheet: no page errors');