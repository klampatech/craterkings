import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: 'new', args: ['--no-sandbox', '--disable-gpu'], defaultViewport: { width: 1600, height: 900 } });
const page = await browser.newPage();
page.on('pageerror', e => console.log('PAGEERROR', String(e).slice(0, 200)));
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const g = (fn, ...a) => page.evaluate(fn, ...a);
await page.goto('http://localhost:3702', { waitUntil: 'networkidle0' });
await page.waitForSelector('#menu:not(.hidden)');
await page.type('#nameInput', 'TrailDiag');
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
for (let i = 0; i < 100; i++) {
  const s = await g(() => { const G = window.__ckGame; return G ? { myTurn: G.myTurn, playing: G.playing } : null; });
  if (s && s.myTurn && !s.playing) break;
  await sleep(300);
}
await g(() => { const G = window.__ckGame; G.weapon = 's1'; G.aimAngle = 1.0; G.power = 75; G.fireShot(); });
// poll for trail; then diagnose
for (let i = 0; i < 200; i++) {
  const d = await g(() => {
    const G = window.__ckGame;
    const tf = G.liveFx.trail;
    if (!tf) return null;
    const n = tf.ev.frames.length / 2;
    const hi = Math.min(Math.max(1, Math.floor(n * Math.min(1, tf.prog))) - 1, n - 1);
    const wx = tf.ev.frames[hi * 2], wy = tf.ev.frames[hi * 2 + 1];
    const px = G.sx(wx), py = G.sy(wy);
    // sample canvas pixels around head
    const c = G.canvas.getContext('2d');
    const sample = [];
    for (const [dx, dy] of [[0,0],[6,0],[-6,0],[0,6],[0,-6],[10,10]]) {
      const x = Math.round(px + dx), y = Math.round(py + dy);
      if (x >= 0 && y >= 0 && x < G.canvas.width && y < G.canvas.height) {
        const p = c.getImageData(x, y, 1, 1).data;
        sample.push([dx, dy, p[0], p[1], p[2], p[3]]);
      }
    }
    return { prog: +tf.prog.toFixed(2), headWorld: [Math.round(wx), Math.round(wy)], headScreen: [Math.round(px), Math.round(py)], canvas: [G.canvas.width, G.canvas.height], zoom: +G.zoom.toFixed(2), dpr: G.dpr, size: tf.ev.size, sample };
  });
  if (d) { console.log(JSON.stringify(d)); break; }
  await sleep(50);
}
await browser.close();
