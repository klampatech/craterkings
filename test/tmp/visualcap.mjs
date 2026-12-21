// Capture mid-flight + explosion frames for visual verification.
import puppeteer from 'puppeteer-core';
const URL = 'http://localhost:3702';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: 'new', args: ['--no-sandbox', '--disable-gpu'], defaultViewport: { width: 1600, height: 900 } });
const page = await browser.newPage();
page.on('pageerror', e => console.log('PAGEERROR', String(e).slice(0, 150)));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
await page.goto(URL, { waitUntil: 'networkidle0' });
await page.waitForSelector('#menu:not(.hidden)');
await page.type('#nameInput', 'VisualCap');
await page.click('#btnCreate');
await page.waitForSelector('#createRoom:not(.hidden)');
await page.select('#crMode', 'score'); await page.select('#crSize', '1');
await page.evaluate(() => { document.getElementById('crLives').value = '9'; });
await page.click('#btnDoCreate');
await page.waitForSelector('#room:not(.hidden)');
await page.click('#btnAddBot'); await sleep(300);
await page.click('#btnReady');
await page.waitForSelector('#select:not(.hidden)');
await page.evaluate(() => [...document.querySelectorAll('.char-card')].find(c => c.textContent.includes('Mirelle')).click());
await page.waitForSelector('#loadoutPicker:not(.hidden)');
const pool = await page.$$('.pool-item');
for (let i = 0; i < 6; i++) await pool[i].click();
await page.click('#btnSubmitLoadout');
await page.waitForSelector('#game:not(.hidden)', { timeout: 15000 });
await sleep(1500);
const g = (fn, ...a) => page.evaluate(fn, ...a);
// wait for my turn, then fire a high-arc shot and capture mid-flight + boom
async function fireAndCapture(tag) {
  for (let i = 0; i < 100; i++) {
    const s = await g(() => { const G = window.__ckGame; return G ? { myTurn: G.myTurn, playing: G.playing, over: G.over } : null; });
    if (!s) return;
    if (s.over) return;
    if (s.myTurn && !s.playing) break;
    await sleep(300);
  }
  await g(async () => {
    const G = window.__ckGame;
    const { previewTrajectory } = await import('/shared/sim.js');
    const { WORLDS, CHARACTERS } = await import('/shared/data.js');
    const me = G.players.find(p => p.pid === G.hooks.myId);
    const foe = G.players.find(p => p.pid !== G.hooks.myId && p.alive);
    const ch = CHARACTERS[me.char];
    const ox = me.x + ch.aimDir * 26, oy = me.y - 34;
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
  // poll for trail active, then capture at ~40% and ~75% flight
  let capA = false, capB = false;
  const t0 = Date.now();
  while (Date.now() - t0 < 12000 && !(capA && capB)) {
    const s = await g(() => { const G = window.__ckGame; return G && G.liveFx.trail ? G.liveFx.trail.prog : -1; });
    if (s >= 0.35 && !capA) { await page.screenshot({ path: `/tmp/vc-${tag}-mid.png` }); capA = true; }
    if (s >= 0.7 && !capB) { await page.screenshot({ path: `/tmp/vc-${tag}-late.png` }); capB = true; }
    if (s < 0 && capA) { // replay finished — grab boom frame if particles active
      const parts = await g(() => window.__ckGame.particles.length);
      if (parts > 5 && !capB) { await page.screenshot({ path: `/tmp/vc-${tag}-boom.png` }); capB = true; }
      if (capB) break;
    }
    await sleep(50);
  }
  console.log(tag, 'captured mid=', capA, 'late=', capB);
  await sleep(1500);
}
await fireAndCapture('shot1');
await sleep(4000);
await fireAndCapture('shot2');
await browser.close();
