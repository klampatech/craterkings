import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', headless: 'new', args: ['--no-sandbox','--disable-gpu'], defaultViewport: { width: 1600, height: 900 } });
const page = await browser.newPage();
page.on('pageerror', e => console.log('PAGEERROR', String(e).slice(0,150)));
const g = (fn,...a) => page.evaluate(fn,...a);
const sleep = ms => new Promise(r=>setTimeout(r,ms));
let pass = 0, fail = 0;
const check = (n, ok, d='') => { console.log((ok?'✓':'✗')+' '+n+(d?' ('+d+')':'')); ok?pass++:fail++; };
await page.goto('http://localhost:3702', { waitUntil: 'networkidle0' });
await page.waitForSelector('#menu:not(.hidden)');
await page.type('#nameInput','FeatTest');
await page.select('#quickSize','1');
await page.click('#btnPractice');
await page.waitForSelector('#room:not(.hidden)', { timeout: 10000 });
await page.click('#btnReady');
await page.waitForSelector('#select:not(.hidden)', { timeout: 15000 });
await page.evaluate(() => [...document.querySelectorAll('.char-card')].find(c=>c.textContent.includes('Mirelle')).click());
await page.waitForSelector('#loadoutPicker:not(.hidden)');
const pool = await page.$$('.pool-item'); for (let i=0;i<6;i++) await pool[i].click();
await page.click('#btnSubmitLoadout');
await page.waitForSelector('#game:not(.hidden)', { timeout: 15000 });
await sleep(1500);
// wait for my turn
for (let i=0;i<100;i++){ const s = await g(()=>{const G=window.__ckGame;return G?{myTurn:G.myTurn,playing:G.playing}:null;}); if(s&&s.myTurn&&!s.playing)break; await sleep(300); }

// --- SCROLL ZOOM ---
const z0 = await g(()=>window.__ckGame.zoom);
await page.mouse.move(800,450);
await page.mouse.wheel({ deltaY: -240 }); // zoom in
await sleep(150);
const z1 = await g(()=>window.__ckGame.zoom);
await page.mouse.wheel({ deltaY: 480 }); // zoom out past start
await sleep(150);
const z2 = await g(()=>window.__ckGame.zoom);
check('scroll up increases zoom', z1 > z0, `${z0.toFixed(2)} -> ${z1.toFixed(2)}`);
check('scroll down decreases zoom', z2 < z1, `${z1.toFixed(2)} -> ${z2.toFixed(2)}`);
// reset zoom
await g(()=>{ window.__ckGame.zoomMult = 1; window.__ckGame.applyZoom(); });

// --- SPACEBAR CHARGE ---
// ensure it's our turn (turn may have advanced during the scroll test)
for (let i=0;i<120;i++){ const s = await g(()=>{const G=window.__ckGame;return G?{myTurn:G.myTurn,playing:G.playing,over:G.over}:null;}); if(s&&(s.over||(s.myTurn&&!s.playing)))break; await sleep(250); }
await g(()=>{ window.__ckGame.setWeapon('s1'); });
const pre = await g(()=>({ myTurn: window.__ckGame.myTurn, playing: window.__ckGame.playing, over: window.__ckGame.over, active: document.activeElement?.tagName, chargeBefore: window.__ckGame.charging }));
console.log('   pre-space state:', JSON.stringify(pre));
const chargeBefore = pre.chargeBefore;
await page.keyboard.down('Space');
await sleep(400);
const charging = await g(()=>window.__ckGame.charging);
const power = await g(()=>window.__ckGame.power);
check('spacebar starts charging', charging === true && !chargeBefore, `charging=${charging}`);
check('power builds while holding space', power > 5, `power=${power.toFixed(0)}`);
const meterVisible = await g(()=>!document.getElementById('powerWrap').classList.contains('hidden'));
check('power meter visible while charging', meterVisible);
await page.keyboard.up('Space');
await sleep(200);
const afterRelease = await g(()=>({charging:window.__ckGame.charging, playing:window.__ckGame.playing}));
check('releasing space fires (replay starts)', afterRelease.playing === true && afterRelease.charging === false, JSON.stringify(afterRelease));

console.log(`\n${pass} passed, ${fail} failed`);
await browser.close();
process.exit(fail?1:0);
