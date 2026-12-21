// Capture screenshots of every visual screen in the game for the README.
// Writes to test/screenshots/ with descriptive names.
import puppeteer from 'puppeteer-core';
import WebSocket from 'ws';
import fs from 'node:fs';

const BASE = process.env.CK_URL || "http://localhost:3702";
const OUT = new URL('./screenshots/', import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// ---- seed a few open rooms so the browser/lobby look populated ----
const seedSockets = [];
async function seedRoom(name, mode, size, world) {
  const ws = new WebSocket(BASE.replace("http", "ws"));
  await new Promise(r => ws.on('open', r));
  ws.send(JSON.stringify({ t: 'setName', name: 'Host' }));
  ws.send(JSON.stringify({ t: 'createRoom', room: { name, mode, size, world, lives: 3 } }));
  await sleep(250);
  seedSockets.push(ws);
}
await seedRoom('Friday Night Fights', 'score', 1, 'verdant');
await seedRoom('Noob Friendly 1v1', 'solo', 1, 'frostbite');
await seedRoom('Beacon Bash', 'beacon', 2, 'dust');
await seedRoom('Crate Rush Party', 'quick', 1, 'orbit');
await sleep(400);

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium', headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1600,900'],
  defaultViewport: { width: 1600, height: 900 },
});
const page = await browser.newPage();
page.on('pageerror', e => console.log('PAGEERROR', String(e).slice(0, 120)));
const g = (fn, ...a) => page.evaluate(fn, ...a);
async function shot(name) { await page.screenshot({ path: OUT + name + '.png' }); console.log('  📸', name); }

try {
  // 1. TITLE + MENU
  await page.goto(BASE, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.waitForSelector('#title:not(.hidden)');
  await sleep(600);
  await shot('00-title');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#menu:not(.hidden)');
  await page.type('#nameInput', 'CraterKing');
  await sleep(300);
  await shot('01-menu');

  // 2. ROOM BROWSER (populated by seeds)
  await page.click('#btnBrowse');
  await page.waitForSelector('#browser:not(.hidden)');
  await sleep(600); // let listRooms render
  await shot('02-browser');

  // 3. CREATE ROOM
  await page.click('#btnBackFromBrowser');
  await page.waitForSelector('#menu:not(.hidden)');
  await page.click('#btnCreate');
  await page.waitForSelector('#createRoom:not(.hidden)');
  await sleep(200);
  await shot('03-create-room');

  // 4. LOBBY — create a practice room vs bots, show the room screen
  await page.click('#btnBackFromCreate');
  await page.waitForSelector('#menu:not(.hidden)');
  await page.click('#btnPractice');
  await page.waitForSelector('#room:not(.hidden)');
  await sleep(500);
  await shot('04-lobby');

  // 5. CHARACTER SELECT grid — click the team's "Choose fighter" action
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('.tc-action')].find(b => /Choose fighter|Change fighter/.test(b.textContent));
    if (btn) btn.click();
  });
  await page.waitForSelector('#select:not(.hidden)');
  await sleep(400);
  await shot('05-character-select');

  // 6. LOADOUT picker — pick a character, then the loadout screen
  await page.evaluate(() => [...document.querySelectorAll('.char-card')].find(c => c.textContent.includes('Mirelle')).click());
  await sleep(300);
  await page.click('#btnPickChar');
  await page.waitForSelector('#loadout:not(.hidden)');
  await sleep(300);
  await shot('06-loadout');

  // 7-10. GAME states — submit loadout, start the match
  await page.evaluate(() => {
    [...document.querySelectorAll('.pool-item')].filter(b => !b.classList.contains('disabled')).slice(0, 6).forEach(b => b.click());
  });
  await page.click('#btnSubmitLoadout');
  await page.waitForSelector('#game:not(.hidden)', { timeout: 15000 });
  await sleep(1800);
  await shot('07-game-start');

  // wait for our turn
  for (let i = 0; i < 120; i++) {
    const s = await g(() => { const G = window.__ckGame; return G ? { myTurn: G.myTurn, playing: G.playing, over: G.over } : null; });
    if (s && (s.over || (s.myTurn && !s.playing))) break;
    await sleep(300);
  }

  // 8. CHARGING — hold space, capture the power meter
  await g(() => { const G = window.__ckGame; G.weapon = 's1'; G.aimAngle = 0.9; });
  await page.keyboard.down('Space');
  await sleep(450);
  await shot('08-charging');
  await page.keyboard.up('Space');
  await sleep(150);

  // 9. IN-FLIGHT projectile
  let inFlight = false;
  const t0 = Date.now();
  while (Date.now() - t0 < 9000 && !inFlight) {
    const on = await g(() => !!(window.__ckGame && window.__ckGame.liveFx.trail));
    if (on) { await shot('09-projectile-in-flight'); inFlight = true; }
    await sleep(50);
  }
  if (!inFlight) console.log('  (missed in-flight window)');

  // 10. EXPLOSION
  let boom = false;
  const t1 = Date.now();
  while (Date.now() - t1 < 9000 && !boom) {
    const n = await g(() => (window.__ckGame ? window.__ckGame.flashes.length + window.__ckGame.particles.length : 0));
    if (n > 6) { await shot('10-explosion'); boom = true; }
    await sleep(40);
  }
  if (!boom) console.log('  (missed explosion window)');

  // 11. GAME OVER overlay (real UI component, populated with the live roster)
  await sleep(1200);
  await g(() => {
    const G = window.__ckGame;
    if (!G) return;
    const stats = G.players.map(p => ({ name: p.name, char: p.char, team: p.team, bot: p.bot, dealt: Math.round(Math.random() * 400), kills: Math.round(Math.random() * 2) }));
    G.onGameOver({ winner: 'red', stats });
  });
  await sleep(400);
  await shot('11-game-over');

  console.log('\nAll screens captured to', OUT);
} catch (e) {
  console.log('SCREENSHOT RUN ERROR:', e.message);
  process.exitCode = 1;
} finally {
  for (const ws of seedSockets) { try { ws.close(); } catch {} }
  await browser.close();
}
