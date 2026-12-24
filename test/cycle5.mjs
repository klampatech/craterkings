// Bead 14 — cycle-5 tells: hit-flash, crater rim, game-over banner
// (canvas tiles) + low-ammo pulse + timer-urgency pulse (CSS asserts).
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage();
await page.goto('http://localhost:3801/', { waitUntil: 'domcontentloaded' });
const out = await page.evaluate(async () => {
  const { Game } = await import('/js/game.js');
  const tiles = [];
  for (const kind of ['hitflash', 'craterrim', 'gameover']) {
    const cv = document.createElement('canvas'); cv.width = 220; cv.height = 120;
    const c = cv.getContext('2d');
    c.fillStyle = '#14182B'; c.fillRect(0, 0, 220, 120);
    const g = Object.create(Game.prototype);
    g.players = [{ pid: 'p1', x: 110, y: 90, aimDir: 1 }];
    g.myId = 'p1'; g.zoom = 1; g.sx = (v) => v; g.sy = (v) => v;
    g.tell = kind === 'craterrim' ? { kind, until: performance.now() + 900, x: 110, y: 90 } : { kind, until: performance.now() + 2500, text: 'GAME OVER — TRIX' };
    g.drawTells(c);
    tiles.push({ kind, png: cv.toDataURL('image/png') });
  }
  const b = document.createElement('button'); b.className = 'wbtn out'; document.body.appendChild(b);
  const ammoAnim = getComputedStyle(b).animationName;
  const tb = document.createElement('div'); tb.id = 'timerBox'; tb.className = 'urgent'; document.body.appendChild(tb);
  const timerAnim = getComputedStyle(tb).animationName;
  return { tiles, ammoAnim, timerAnim };
});
const dir = path.resolve('test/screenshots/v3/cycle5');
fs.mkdirSync(dir, { recursive: true });
for (const t of out.tiles) fs.writeFileSync(path.join(dir, `${t.kind}.png`), Buffer.from(t.png.split(',')[1], 'base64'));
console.log(out.ammoAnim !== 'none' && out.timerAnim !== 'none' ? `✅ cycle5: 3 canvas tiles + css pulses (ammo=${out.ammoAnim}, timer=${out.timerAnim})` : `❌ css pulses: ammo=${out.ammoAnim} timer=${out.timerAnim}`);
const b2 = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: 'new', args: ['--no-sandbox', '--disable-gpu'], defaultViewport: { width: 700, height: 160 } });
const p2 = await b2.newPage();
await p2.setContent(`<body style="margin:0;background:#14182B;font-family:sans-serif"><div style="display:flex;gap:6px;padding:10px">${out.tiles.map(t => `<div><img src="${t.png}" style="width:220px;height:120px;display:block"><div style="color:#8b93a8;font-size:9px">${t.kind}</div></div>`).join('')}</div></body>`);
await new Promise(r => setTimeout(r, 300));
await p2.screenshot({ path: path.resolve('test/screenshots/v3/20-cycle5-tells.png') });
await b2.close(); await browser.close();
console.log('✅ sheet test/screenshots/v3/20-cycle5-tells.png');
