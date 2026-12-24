// Bead 12 — cycle 3 tells: charge halo, shield-break shards, ringout flash,
// frost crystals, burn flames. Stub-drawn through Game.prototype.drawTells.
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage();
await page.goto('http://localhost:3801/', { waitUntil: 'domcontentloaded' });
const tiles = await page.evaluate(async () => {
  const { Game } = await import('/js/game.js');
  const kinds = ['charge', 'shieldbreak', 'ringout', 'frost', 'burn'];
  const out = [];
  for (const kind of kinds) {
    const cv = document.createElement('canvas'); cv.width = 220; cv.height = 120;
    const c = cv.getContext('2d');
    c.fillStyle = '#14182B'; c.fillRect(0, 0, 220, 120);
    const g = Object.create(Game.prototype);
    g.players = [{ pid: 'p1', x: 110, y: 90, aimDir: 1, frost: kind === 'frost' ? 1 : 0, burn: kind === 'burn' ? 1 : 0 }];
    g.myId = 'p1'; g.zoom = 1; g.sx = (v) => v; g.sy = (v) => v;
    g.charging = kind === 'charge';
    g.tell = ['shieldbreak', 'ringout'].includes(kind) ? { kind, until: performance.now() + 900 } : null;
    g.drawTells(c);
    out.push({ kind, png: cv.toDataURL('image/png') });
  }
  return out;
});
const dir = path.resolve('test/screenshots/v3/cycle3');
fs.mkdirSync(dir, { recursive: true });
for (const t of tiles) fs.writeFileSync(path.join(dir, `${t.kind}.png`), Buffer.from(t.png.split(',')[1], 'base64'));
const b2 = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: 'new', args: ['--no-sandbox', '--disable-gpu'], defaultViewport: { width: 1140, height: 160 } });
const p2 = await b2.newPage();
await p2.setContent(`<body style="margin:0;background:#14182B;font-family:sans-serif"><div style="display:flex;gap:6px;padding:10px">${tiles.map(t => `<div><img src="${t.png}" style="width:220px;height:120px;display:block"><div style="color:#8b93a8;font-size:9px">${t.kind}</div></div>`).join('')}</div></body>`);
await new Promise(r => setTimeout(r, 300));
await p2.screenshot({ path: path.resolve('test/screenshots/v3/18-cycle3-tells.png') });
await b2.close(); await browser.close();
console.log(`✅ cycle3: ${tiles.length} tell tiles; sheet test/screenshots/v3/18-cycle3-tells.png`);
