// Bead 20 — cycle-11 tells: yourTurn flash, super-launch burst, shield
// shimmer, charge-release flash (canvas tiles) + match-point pulse (CSS).
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage();
await page.goto('http://localhost:3801/', { waitUntil: 'domcontentloaded' });
const out = await page.evaluate(async () => {
  const { Game } = await import('/js/game.js');
  const tiles = [];
  for (const kind of ['yourturn', 'ssburst', 'shimmer', 'chargeflash']) {
    const cv = document.createElement('canvas'); cv.width = 220; cv.height = 120;
    const c = cv.getContext('2d');
    c.fillStyle = '#14182B'; c.fillRect(0, 0, 220, 120);
    const g = Object.create(Game.prototype);
    g.players = [{ pid: 'p1', x: 110, y: 90, aimDir: 1, shield: kind === 'shimmer' ? 50 : 0, shieldRegen: kind === 'shimmer' }];
    g.myId = 'p1'; g.zoom = 1; g.sx = (v) => v; g.sy = (v) => v;
    g.tell = kind === 'ssburst' ? { kind, until: performance.now() + 600, x: 136, y: 56 } : { kind, until: performance.now() + 500 };
    g.drawTells(c);
    tiles.push({ kind, png: cv.toDataURL('image/png') });
  }
  const d = document.createElement('div'); d.className = 'low'; document.body.appendChild(d);
  const lowAnim = getComputedStyle(d).animationName;
  return { tiles, lowAnim };
});
const dir = path.resolve('test/screenshots/v3/cycle11');
fs.mkdirSync(dir, { recursive: true });
for (const t of out.tiles) fs.writeFileSync(path.join(dir, `${t.kind}.png`), Buffer.from(t.png.split(',')[1], 'base64'));
console.log(out.lowAnim !== 'none' ? `✅ cycle11: 4 canvas tiles + css pulse (low=${out.lowAnim})` : `❌ css pulse: low=${out.lowAnim}`);
const b2 = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: 'new', args: ['--no-sandbox', '--disable-gpu'], defaultViewport: { width: 900, height: 160 } });
const p2 = await b2.newPage();
await p2.setContent(`<body style="margin:0;background:#14182B;font-family:sans-serif"><div style="display:flex;gap:6px;padding:10px">${out.tiles.map(t => `<div><img src="${t.png}" style="width:220px;height:120px;display:block"><div style="color:#8b93a8;font-size:9px">${t.kind}</div></div>`).join('')}</div></body>`);
await new Promise(r => setTimeout(r, 300));
await p2.screenshot({ path: path.resolve('test/screenshots/v3/26-cycle11-tells.png') });
await b2.close(); await browser.close();
console.log('✅ sheet test/screenshots/v3/26-cycle11-tells.png');
