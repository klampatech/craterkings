import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: 'new', args: ['--no-sandbox', '--disable-gpu'], defaultViewport: { width: 1600, height: 900 } });
const page = await browser.newPage();
page.on('pageerror', e => console.log('PAGEERROR', String(e).slice(0,150)));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const g = (fn, ...a) => page.evaluate(fn, ...a);
await page.goto('http://localhost:3702', { waitUntil: 'networkidle0' });
await page.waitForSelector('#menu:not(.hidden)');
await page.type('#nameInput', 'BoomCap');
await page.click('#btnCreate'); await page.waitForSelector('#createRoom:not(.hidden)');
await page.select('#crMode', 'score'); await page.select('#crSize', '1');
await page.evaluate(() => { document.getElementById('crLives').value = '9'; });
await page.click('#btnDoCreate'); await page.waitForSelector('#room:not(.hidden)');
await page.click('#btnAddBot'); await sleep(300); await page.click('#btnReady');
await page.waitForSelector('#select:not(.hidden)');
await page.evaluate(() => [...document.querySelectorAll('.char-card')].find(c => c.textContent.includes('Mirelle')).click());
await page.waitForSelector('#loadoutPicker:not(.hidden)');
const pool = await page.$$('.pool-item'); for (let i = 0; i < 6; i++) await pool[i].click();
await page.click('#btnSubmitLoadout');
await page.waitForSelector('#game:not(.hidden)', { timeout: 15000 });
await sleep(1500);
let got = false;
const tEnd = Date.now() + 120000;
while (!got && Date.now() < tEnd) {
  for (let i = 0; i < 100; i++) {
    const s = await g(() => { const G = window.__ckGame; return G ? { myTurn: G.myTurn, playing: G.playing, over: G.over } : null; });
    if (!s || s.over) break;
    if (s.myTurn && !s.playing) break;
    await sleep(300);
  }
  await g(async () => {
    const G = window.__ckGame;
    if (!G || G.over) return;
    const { previewTrajectory } = await import('/shared/sim.js');
    const { WORLDS, CHARACTERS } = await import('/shared/data.js');
    const me = G.players.find(p => p.pid === G.hooks.myId);
    const foe = G.players.find(p => p.pid !== G.hooks.myId && p.alive);
    if (!me || !foe) return;
    const ch = CHARACTERS[me.char];
    const ox = me.x + me.aimDir * 26, oy = me.y - 34;
    const facing = me.facing ?? 1;
    const toWorld = (a) => facing >= 0 ? -a : Math.PI + a;
    let best = { angle: 0.9, power: 70, d: 1e9 };
    for (let ang = 0.3; ang <= 1.4; ang += 0.05) for (let p = 40; p <= 100; p += 2) {
      const pts = previewTrajectory(G.terrain, G.wind, WORLDS[G.info.worldId], ox, oy, toWorld(ang), p);
      let d = 1e9;
      for (let i = 0; i < pts.length; i += 2) d = Math.min(d, Math.hypot(pts[i] - foe.x, pts[i + 1] - (foe.y - 20)));
      if (d < best.d) best = { angle: ang, power: p, d };
    }
    G.weapon = 's1'; G.aimAngle = best.angle; G.power = best.power; G.fireShot();
  });
  const t0 = Date.now();
  while (Date.now() - t0 < 15000 && !got) {
    const d = await g(() => {
      const G = window.__ckGame;
      const fl = G.flashes[0];
      if (!fl) return null;
      const x = Math.round(G.sx(fl.x)), y = Math.round(G.sy(fl.y));
      const c = G.canvas.getContext('2d');
      const sample = [];
      for (const [dx, dy] of [[0,0],[15,0],[30,0]]) {
        const px = x + dx;
        if (px>=0&&y>=0&&px<G.canvas.width&&y<G.canvas.height) { const p = c.getImageData(px,y,1,1).data; sample.push([dx,p[0],p[1],p[2]]); }
      }
      return { t: +fl.t.toFixed(2), r: fl.r, sample, parts: G.particles.length };
    });
    if (d && d.t > 0.12) {
      console.log('FLASH DBG:', JSON.stringify(d));
      await page.screenshot({ path: '/tmp/vc-boom.png' });
      got = true;
    }
    await sleep(40);
  }
}
console.log('boom captured:', got);
await browser.close();
