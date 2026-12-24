// Bead 11 — improvement cycle 2: utility/knockback tells.
// Part A (live WS): a hit produces a kb event and terr ops (the client turns
// those into the knockback streak + crater dust; asserted here so the test
// fails without the server-side half).
// Part B (stub-drawn tiles): the three utility tells (grapple rope + swing,
// boost jet, blink ring) drawn through Game.prototype.drawTells with a stub
// instance — fails without the drawTells code. Contact sheet + eyes.
import fs from 'node:fs';
import path from 'node:path';
import WebSocket from 'ws';
import puppeteer from 'puppeteer-core';
import { CHARACTERS } from '../shared/data.js';

const WS_URL = process.env.CK_URL || 'ws://localhost:3801';

// ---- Part A: live event halves ----
const res = await new Promise((resolve) => {
  const ws = new WebSocket(WS_URL);
  let myId = null, started = false, selected = false;
  let kb = false, terr = false;
  const gt = setTimeout(() => resolve({ kb, terr, timeout: true }), 90000);
  ws.on('message', (raw) => {
    const m = JSON.parse(raw);
    if (m.t === 'welcome') { if (!started) { started = true; myId = m.id; ws.send(JSON.stringify({ t: 'setName', name: 'TL' })); ws.send(JSON.stringify({ t: 'practice', size: 1 })); } return; }
    if (m.t === 'room') { if (selected) return; selected = true; myId = m.youId || myId; ws.send(JSON.stringify({ t: 'select', char: 'kestrel', loadout: ['grappleLine', 'boostPack', 'hailburst', 'seekerRocket', 'glideCloth', 'blazeFlask'] })); return; }
    if (m.t === 'state') { return; }
    if (m.t === 'yourTurn') { ws.send(JSON.stringify({ t: 'shot', shot: 's1', angle: 0.5, power: 60 })); return; }
    if (m.t === 'shot') {
      for (const ev of m.events || []) { if (ev.k === 'kb') kb = true; if (ev.k === 'terr') terr = true; }
      if (kb && terr) { clearTimeout(gt); ws.close(); resolve({ kb, terr }); }
    }
  });
  ws.on('error', () => { clearTimeout(gt); resolve({ kb, terr, err: true }); });
});
console.log(res.kb && res.terr ? '✅ live: hit produces kb event + terr ops (client turns these into streak + crater dust)' : `❌ live halves: kb=${res.kb} terr=${res.terr}`);

// ---- Part B: tell tiles ----
const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage();
await page.goto('http://localhost:3801/', { waitUntil: 'domcontentloaded' });
const tiles = await page.evaluate(async () => {
  const mod = await import('/js/game.js');
  const Game = mod.Game;
  const out = [];
  for (const kind of ['grapple', 'boost', 'blink']) {
    const cv = document.createElement('canvas'); cv.width = 220; cv.height = 120;
    const c = cv.getContext('2d');
    c.fillStyle = '#14182B'; c.fillRect(0, 0, 220, 120);
    const g = Object.create(Game.prototype);
    g.players = [{ pid: 'p1', x: 110, y: 90, aimDir: 1 }];
    g.myId = 'p1'; g.zoom = 1; g.sx = (v) => v; g.sy = (v) => v;
    g.tell = kind === 'blink' ? { kind, until: performance.now() + 900, x: 60, y: 60 } : { kind, until: performance.now() + 1200 };
    g.drawTells(c);
    out.push({ kind, png: cv.toDataURL('image/png') });
  }
  return out;
});
const dir = path.resolve('test/screenshots/v3/tells');
fs.mkdirSync(dir, { recursive: true });
for (const t of tiles) fs.writeFileSync(path.join(dir, `${t.kind}.png`), Buffer.from(t.png.split(',')[1], 'base64'));
// sheet
const html = `<body style="margin:0;background:#14182B;font-family:sans-serif"><div style="display:flex;gap:6px;padding:10px">${tiles.map(t => `<div><img src="${t.png}" style="width:220px;height:120px;display:block"><div style="color:#8b93a8;font-size:9px">${t.kind}</div></div>`).join('')}</div></body>`;
const b2 = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: 'new', args: ['--no-sandbox', '--disable-gpu'], defaultViewport: { width: 700, height: 160 } });
const p2 = await b2.newPage();
await p2.setContent(html);
await new Promise(r => setTimeout(r, 300));
await p2.screenshot({ path: path.resolve('test/screenshots/v3/17-tells.png') });
await b2.close(); await browser.close();
console.log(`✅ tells: ${tiles.length} tiles drawn through Game.prototype.drawTells; sheet test/screenshots/v3/17-tells.png`);
process.exit(res.kb && res.terr ? 0 : 1);