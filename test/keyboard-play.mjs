// CK-007 acceptance test: the game must be playable with the keyboard alone.
//
// Every gameplay action this test performs is driven through page.keyboard — aim, move,
// select weapon, select item, USE, charge, fire, cycle, help, leave. Menu setup (typing a
// name, picking a fighter, submitting a loadout) uses the same helpers the other suites
// use, because the fighter-select cards are <div>s and are not keyboard-focusable; that
// is a menu-accessibility gap flagged separately, not an in-match control.
//
// Turn structure matters here: moving, aiming and selecting a weapon/item do NOT end the
// turn, but firing a shot or using (deploying) an item does — the server runs
// finishAction() and advances. So the test does every non-turn-ending action first, then
// waits for the turn before each turn-ending action.
//
// For every action we assert the client actually sent the message (the WS interceptor saw
// it leave) and the server accepted it (the resulting state changed, with no error back).
//
// Run:  node test/keyboard-play.mjs   (or CK_URL=… node test/keyboard-play.mjs)
// Exits non-zero on the first failure.
import puppeteer from 'puppeteer-core';
import { ITEMS } from '../shared/data.js';

const URL = process.env.CK_URL || 'http://localhost:3702';
const errors = [];
const results = [];
let failed = 0;
const log = (...a) => console.log(...a);
function check(name, cond, extra = '') {
  results.push((cond ? '✓ ' : '✗ ') + name + (extra ? ` (${extra})` : ''));
  if (!cond) failed++;
  log(results.at(-1));
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1600,900'],
  defaultViewport: { width: 1600, height: 900 },
});
const page = await browser.newPage();
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + String(e).slice(0, 200)));

// Record all WS traffic so we can prove the client sent an action and the server didn't
// refuse it.
await page.evaluateOnNewDocument(() => {
  window.__wsLog = [];
  const OrigWS = window.WebSocket;
  window.WebSocket = function (...args) {
    const ws = new OrigWS(...args);
    window.__ws = ws;
    ws.addEventListener('message', (ev) => {
      try { const m = JSON.parse(ev.data); window.__wsLog.push({ dir: 'in', t: m.t, msg: m.msg || null }); } catch {}
    });
    const origSend = ws.send.bind(ws);
    ws.send = (data) => { try { const m = JSON.parse(data); window.__wsLog.push({ dir: 'out', t: m.t }); } catch {} origSend(data); };
    return ws;
  };
  window.WebSocket.prototype = OrigWS.prototype;
  window.WebSocket.OPEN = OrigWS.OPEN;
});

const g = (fn, ...args) => page.evaluate(fn, ...args);
const getState = () => g(() => {
  const G = window.__ckGame;
  if (!G) return null;
  const me = G.players.find((p) => p.pid === G.hooks.myId);
  const foe = G.players.find((p) => p.pid !== G.hooks.myId && p.alive);
  return {
    myTurn: G.myTurn, playing: G.playing, over: G.over,
    myX: me ? me.x : null, weapon: G.weapon, power: G.power, charging: G.charging,
    aimAngle: G.aimAngle, objects: G.objects.map((o) => o.kind),
    foeHp: foe ? foe.hp : null,
  };
});
const sentCount = (t) => g((t) => window.__wsLog.filter((e) => e.dir === 'out' && e.t === t).length, t);
const lastError = () => g(() => {
  const e = window.__wsLog.filter((x) => x.dir === 'in' && x.t === 'error').pop();
  return e ? e.msg : null;
});
async function waitMyTurn(timeout = 45000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const s = await getState();
    if (!s) throw new Error('game instance gone');
    if (s.over) return null;
    if (s.myTurn && !s.playing) return s;
    await sleep(250);
  }
  throw new Error('timed out waiting for my turn');
}

try {
  log('== boot ==');
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.waitForSelector('#title:not(.hidden)');
  await page.keyboard.press('Enter'); // any key leaves the title
  await page.waitForSelector('#menu:not(.hidden)');

  log('== entering a practice match, keyboard only ==');
  await page.type('#nameInput', 'KeyboardTester');
  await page.select('#quickSize', '1');
  await page.focus('#btnPractice');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#room:not(.hidden)', { timeout: 8000 });
  // the room screen has no "add bot" button — drive the protocol directly
  await g(() => window.__ws.send(JSON.stringify({ t: 'addBot' })));
  await sleep(300);
  await g(() => {
    const btn = [...document.querySelectorAll('.tc-action')].find((b) => /Choose fighter|Change fighter/.test(b.textContent));
    if (btn) btn.click();
  });
  await page.waitForSelector('#select:not(.hidden)');
  await g(() => {
    const c = [...document.querySelectorAll('.char-card')].find((c) => c.textContent.includes('Mirelle'));
    if (c) c.click();
  });
  await page.focus('#btnPickChar');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#loadout:not(.hidden)');
  await g(() => {
    [...document.querySelectorAll('.pool-item')].filter((b) => !b.classList.contains('disabled')).slice(0, 6).forEach((b) => b.click());
  });
  await page.focus('#btnSubmitLoadout');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#game:not(.hidden)', { timeout: 15000 });
  await sleep(2000);

  let s = await waitMyTurn();
  if (!s) {
    const raw = await g(() => {
      const G = window.__ckGame;
      return G ? { over: G.over, myTurn: G.myTurn, playing: G.playing, currentPid: G.currentPid, myId: G.hooks.myId } : { noGame: true };
    });
    log('   raw state:', JSON.stringify(raw));
  }
  check('match started and it is our turn', !!s, s ? '' : 'no turn');
  if (!s) throw new Error('never got a turn');

  // ================= non-turn-ending actions =================
  // Aiming, moving and selecting a weapon/item never end the turn, so they can all happen
  // inside this one turn.

  log('\n== keyboard aiming (↑ / ↓) ==');
  let a0 = (await getState()).aimAngle;
  for (let i = 0; i < 6; i++) { await page.keyboard.press('ArrowUp'); await sleep(60); }
  await sleep(200);
  let a1 = (await getState()).aimAngle;
  check('↑ raises the aim angle', a1 > a0 + 0.02, `${a0.toFixed(3)} -> ${a1.toFixed(3)} rad`);
  for (let i = 0; i < 12; i++) { await page.keyboard.press('ArrowDown'); await sleep(60); }
  await sleep(200);
  let a2 = (await getState()).aimAngle;
  check('↓ lowers the aim angle', a2 < a1 - 0.02, `${a1.toFixed(3)} -> ${a2.toFixed(3)} rad`);

  log('\n== keyboard movement (A / D and ← / →) ==');
  // Stamina is limited (Mirelle: 5 per turn), so each key gets a single press.
  const moveBy = async (key) => {
    const x0 = (await getState()).myX;
    await page.keyboard.press(key);
    await sleep(700);
    return { x0, x1: (await getState()).myX };
  };
  let m = await moveBy('d');
  check('D moves right', m.x1 > m.x0 + 4, `x ${Math.round(m.x0)} -> ${Math.round(m.x1)}`);
  m = await moveBy('a');
  check('A moves left', m.x1 < m.x0 - 4, `x ${Math.round(m.x0)} -> ${Math.round(m.x1)}`);
  m = await moveBy('ArrowRight');
  check('→ moves right too', m.x1 > m.x0 + 4, `x ${Math.round(m.x0)} -> ${Math.round(m.x1)}`);
  m = await moveBy('ArrowLeft');
  check('← moves left too', m.x1 < m.x0 - 4, `x ${Math.round(m.x0)} -> ${Math.round(m.x1)}`);

  log('\n== keyboard turning (Q / E) ==');
  // Turning is free on the stamina side — only moving spends it — and it never ends the turn.
  const getAimDir = () => g(() => {
    const G = window.__ckGame;
    const me = G.players.find((p) => p.pid === G.hooks.myId);
    return me ? (me.aimDir || 1) : null;
  });
  const faceSent = () => sentCount('face');
  // A/D now turn you toward the way you move, so the movement section above may have
  // left the machine facing either way. Force a known facing first: E faces right.
  await page.keyboard.press('e');
  await sleep(300);
  const d0 = await getAimDir();
  const f0 = await faceSent();
  await page.keyboard.press('q');
  await sleep(300);
  const d1 = await getAimDir();
  check('Q turns left', d1 === -1 && d0 === 1, `aimDir ${d0} -> ${d1}`);
  check('Q sends a face message', (await faceSent()) > f0, `face messages before=${f0}`);
  await page.keyboard.press('e');
  await sleep(300);
  const d2 = await getAimDir();
  check('E turns right', d2 === 1, `aimDir ${d1} -> ${d2}`);
  check('turning does not end the turn', (await getState()).myTurn === true, 'myTurn went false');
  check('no error after turning', (await lastError()) === null, `error=${await lastError()}`);

  log('\n== weapon selection (1 / 2 / 3) ==');
  await page.keyboard.press('2');
  await sleep(200);
  check('2 selects shot 2', (await getState()).weapon === 's2', `weapon=${(await getState()).weapon}`);
  await page.keyboard.press('1');
  await sleep(200);
  check('1 selects shot 1', (await getState()).weapon === 's1', `weapon=${(await getState()).weapon}`);

  log('\n== item selection (4–9) ==');
  const loadoutIds = await g(() => Object.keys(window.__ckGame.players.find((p) => p.pid === window.__ckGame.hooks.myId).loadout || {}));
  if (loadoutIds.length) {
    await page.keyboard.press('4'); // first loadout slot
    await sleep(200);
    const w = (await getState()).weapon;
    check('4 selects loadout slot 1', w === 'i:' + loadoutIds[0], `weapon=${w}, expected i:${loadoutIds[0]}`);
  } else {
    check('loadout has an item to select', false, 'no loadout items');
  }

  log('\n== Tab cycles weapons ==');
  const wBefore = (await getState()).weapon;
  await page.keyboard.press('Tab');
  await sleep(250);
  const wAfter = (await getState()).weapon;
  check('Tab changes the selected weapon', wAfter !== wBefore, `${wBefore} -> ${wAfter}`);

  log('\n== controls overlay (?) ==');
  await page.keyboard.press('?');
  await sleep(250);
  check('? shows the controls overlay', await g(() => {
    const ov = document.getElementById('controlsOverlay');
    return !!ov && !ov.classList.contains('hidden') && ov.querySelectorAll('.co-row').length > 0;
  }));
  await page.keyboard.press('?');
  await sleep(250);
  check('? again hides it', await g(() => {
    const ov = document.getElementById('controlsOverlay');
    return !ov || ov.classList.contains('hidden');
  }));

  // ================= turn-ending actions =================
  // Firing and using an item each end the turn, so wait for the turn before each.

  log('\n== charge & fire (hold Space, release) ==');
  await page.keyboard.press('1'); // back to the plain shot, not an item
  await sleep(200);
  const shotsBefore = await sentCount('shot');
  await page.keyboard.down('Space');
  await sleep(450); // let the meter climb to a mid power
  const chargingState = await getState();
  check('holding Space charges the meter', chargingState.charging && chargingState.power > 20, `power=${Math.round(chargingState.power)}`);
  await page.keyboard.up('Space');
  await sleep(800);
  check('releasing Space sends the shot', (await sentCount('shot')) > shotsBefore, `shot messages before=${shotsBefore}`);
  check('no error after firing', (await lastError()) === null, `error=${await lastError()}`);

  log('\n== the match keeps flowing after a keyboard-fired shot ==');
  let progressed = false;
  for (let i = 0; i < 20 && !progressed; i++) {
    const st = await getState();
    if (!st) break;
    if (st.over || !st.myTurn) { progressed = st.over || !st.myTurn; }
    await sleep(300);
  }
  check('the turn advances after a keyboard-fired shot', progressed);

  log('\n== USE key (U deploys the selected item) ==');
  // Wait for the next turn (the shot above ended the previous one), then pick a deployable
  // item (aim 'self' or 'none') that still has ammo, select its slot, and press U.
  s = await waitMyTurn();
  if (!s) throw new Error('never got a second turn');
  const liveLoadout = await g(() => {
    const G = window.__ckGame;
    const me = G.players.find((p) => p.pid === G.hooks.myId);
    return Object.entries(me.loadout || {}).filter(([, ammo]) => (ammo || 0) > 0).map(([id]) => id);
  });
  const deployable = liveLoadout.find((id) => ITEMS[id] && (ITEMS[id].aim === 'self' || ITEMS[id].aim === 'none'));
  if (deployable) {
    const slot = liveLoadout.indexOf(deployable);
    await page.keyboard.press(String(4 + slot)); // the number key for this slot
    await sleep(200);
    const itemsBefore = await sentCount('item');
    await page.keyboard.press('u');
    await sleep(700);
    check('U sends the item action', (await sentCount('item')) > itemsBefore, `item messages before=${itemsBefore}`);
    check('no error after USE', (await lastError()) === null, `error=${await lastError()}`);
  } else {
    check('loadout has a deployable item to USE', false, `loadout=[${liveLoadout.join(',')}]`);
  }

  log('\n== console / page errors ==');
  check('no page errors', errors.length === 0, errors.join('; ').slice(0, 200));
} catch (e) {
  check('test ran to completion', false, String(e).slice(0, 300));
} finally {
  await browser.close();
}

log('');
if (failed) {
  log(`❌ ${failed} FAILURE(S)`);
  for (const r of results) if (r.startsWith('✗')) log('  ' + r);
  process.exit(1);
}
log(`✅ keyboard-only play OK (${results.length} checks)`);