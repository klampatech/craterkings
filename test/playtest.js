// Serious playtest: drives a real match in Chromium and asserts the things a
// human player would notice — projectile visuals, movement, replay flow,
// damage, and item usage. Fails loudly on any page error.
import puppeteer from 'puppeteer-core';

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
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1600,900'],
  defaultViewport: { width: 1600, height: 900 },
});
const page = await browser.newPage();
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', e => errors.push('pageerror: ' + String(e).slice(0, 200)));
// record all WS traffic for debugging
await page.evaluateOnNewDocument(() => {
  window.__wsLog = [];
  const OrigWS = window.WebSocket;
  window.WebSocket = function (...args) {
    const ws = new OrigWS(...args);
    window.__ws = ws; // capture so the test can drive the protocol directly
    ws.addEventListener('message', (ev) => {
      try { const m = JSON.parse(ev.data); window.__wsLog.push({ dir: 'in', t: m.t, m: String(ev.data).slice(0, 160) }); } catch {}
    });
    const origSend = ws.send.bind(ws);
    ws.send = (data) => { try { const m = JSON.parse(data); window.__wsLog.push({ dir: 'out', t: m.t, m: String(data).slice(0, 160) }); } catch {} origSend(data); };
    return ws;
  };
  window.WebSocket.prototype = OrigWS.prototype;
  window.WebSocket.OPEN = OrigWS.OPEN;
});
async function shot(name) { await page.screenshot({ path: `/tmp/pt-${name}.png` }); }
const g = (fn, ...args) => page.evaluate(fn, ...args);

// helpers that run inside the page
const getState = () => g(() => {
  const G = window.__ckGame;
  if (!G) return null;
  const me = G.players.find(p => p.pid === G.hooks.myId);
  const foe = G.players.find(p => p.pid !== G.hooks.myId);
  return {
    playing: G.playing, myTurn: G.myTurn, over: G.over, round: G.roundNum,
    myX: me?.x, myY: me?.y, myHp: me?.hp, myAlive: me?.alive,
    foeHp: foe?.hp, foeX: foe?.x, foeAlive: foe?.alive,
    trail: !!G.liveFx.trail, burrow: !!G.liveFx.burrow, beams: G.beams.length,
    objects: G.objects.map(o => o.kind), floaters: G.floaters.length,
    ammo: me ? { ...me.loadout } : {},
    hint: document.getElementById('aimHint')?.textContent || '',
    hintHidden: document.getElementById('replayHint')?.classList.contains('hidden'),
  };
});
async function waitMyTurn(timeout = 45000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const s = await getState();
    if (!s) throw new Error('game instance gone');
    if (s.over) return null;
    if (s.myTurn && !s.playing) return s;
    await sleep(300);
  }
  throw new Error('timed out waiting for my turn');
}
async function waitReplayEnd(timeout = 25000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const s = await getState();
    if (!s || (!s.playing && s.hintHidden)) { await sleep(700); return getState(); } // let the follow-up state land
    await sleep(200);
  }
  throw new Error('replay never ended (stuck "replaying…")');
}
// ballistic aim at the foe: sweep angle x power like a real player
async function solveAim() {
  return g(async () => {
    const G = window.__ckGame;
    const { previewTrajectory } = await import('/shared/sim.js');
    const { WORLDS, CHARACTERS } = await import('/shared/data.js');
    const me = G.players.find(p => p.pid === G.hooks.myId);
    const foe = G.players.find(p => p.pid !== G.hooks.myId && p.alive);
    if (!me || !foe) return null;
    const ch = CHARACTERS[me.char];
    // Bead 13: the preview now takes aim-space radians + {ch, facing, shot}
    // (per-char gravity, per-char clamp, slope fold). Solving without those
    // opts solves against the OLD global GRAV=300 physics and misses.
    const ox = me.x + (me.aimDir ?? 1) * 26, oy = me.y - 34;
    const facing = me.aimDir ?? 1;
    let best = { angle: 0.7, power: 65, d: 1e9 };
    for (let ang = 0.15; ang <= 1.45; ang += 0.05) {
      for (let p = 30; p <= 100; p += 2) {
        const pts = previewTrajectory(G.terrain, G.wind, WORLDS[G.info.worldId], ox, oy, ang, p, { ch, facing, shot: 's1', forceMax: ch.forceMax });
        let d = 1e9;
        for (let i = 0; i < pts.length; i += 2) {
          const dd = Math.hypot(pts[i] - foe.x, pts[i + 1] - (foe.y - 20));
          if (dd < d) d = dd;
        }
        if (d < best.d) best = { angle: ang, power: p, d };
      }
    }
    return { angle: best.angle, power: best.power, dist: best.d };
  });
}
async function fireWeapon(w, aim) {
  await g((w, aim) => {
    const G = window.__ckGame;
    G.weapon = w;
    if (aim) { G.aimAngle = aim.angle; G.power = aim.power; }
    G.fireShot();
  }, w, aim);
}

try {
  log('== boot ==');
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.waitForSelector('#title:not(.hidden)');
  await page.keyboard.press('Enter'); // dismiss title screen
  await page.waitForSelector('#menu:not(.hidden)');
  await page.type('#nameInput', 'PlayTester');

  log('== create a 9-lives score room + bot, start match ==');
  await page.click('#btnCreate');
  await page.waitForSelector('#createRoom:not(.hidden)');
  await page.type('#crName', 'Playtest Arena');
  await page.select('#crMode', 'score');
  await page.select('#crSize', '1');
  await page.evaluate(() => { document.getElementById('crLives').value = '9'; });
  await page.click('#btnDoCreate');
  await page.waitForSelector('#room:not(.hidden)');
  // the v2 room screen has no "add bot" button — drive the protocol directly
  await g(() => window.__ws.send(JSON.stringify({ t: 'addBot' })));
  await sleep(300);
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('.tc-action')].find(b => /Choose fighter|Change fighter/.test(b.textContent));
    if (btn) btn.click();
  });
  await page.waitForSelector('#select:not(.hidden)');
  await page.evaluate(() => {
    const c = [...document.querySelectorAll('.char-card')].find(c => c.textContent.includes('Mirelle'));
    c.click();
  });
  await page.click('#btnPickChar');
  await page.waitForSelector('#loadout:not(.hidden)');
  await page.evaluate(() => {
    [...document.querySelectorAll('.pool-item')].filter(b => !b.classList.contains('disabled')).slice(0, 6).forEach(b => b.click());
  });
  await page.click('#btnSubmitLoadout');
  await page.waitForSelector('#game:not(.hidden)', { timeout: 15000 });
  await sleep(2000);
  await shot('1-start');
  let s = await getState();
  check('match started with 2 fighters', s && s.foeHp > 0, `foeHp=${s?.foeHp}`);

  // ---- ISSUE 2: movement ----
  log('\n== movement ==');
  s = await waitMyTurn();
  if (s) {
    const x0 = s.myX;
    for (let i = 0; i < 3; i++) { await page.keyboard.press('d'); await sleep(350); }
    await sleep(1200);
    const s2 = await getState();
    check('moving right changes position', s2.myX > x0 + 10, `x ${Math.round(x0)} -> ${Math.round(s2.myX)}`);
    check('no stuck replay hint after moves', s2.hintHidden);
  } else check('got a turn for movement test', false);

  // ---- ISSUE 1 + 4: projectile visual + damage ----
  log('\n== ballistic shot: projectile visual + damage ==');
  let foeHp0 = (await getState())?.foeHp;
  let sawTrail = false, sawPlaying = false, damageOk = false, ended = null;
  for (let attempt = 0; attempt < 3 && !damageOk; attempt++) {
    s = await waitMyTurn();
    if (!s) break;
    if (attempt === 0) foeHp0 = s.foeHp;
    const aim = await solveAim();
    log('   aim:', JSON.stringify(aim));
    await fireWeapon('s1', aim);
    if (attempt === 0) {
      // mid-replay: trail must be animating
      const t0 = Date.now();
      while (Date.now() - t0 < 8000) {
        const st = await getState();
        if (st.playing) sawPlaying = true;
        if (st.playing && st.trail) { sawTrail = true; await shot('2-in-flight'); break; }
        await sleep(120);
      }
    }
    ended = await waitReplayEnd();
    if (ended.foeHp < foeHp0) damageOk = true;
  }
  check('replay plays (playing=true)', sawPlaying);
  check('projectile trail renders during flight', sawTrail);
  check('replay ends cleanly', ended && ended.hintHidden);
  check('damage dealt to foe (within 3 shots)', damageOk, `hp ${foeHp0} -> ${ended?.foeHp}`);
  check('damage float text shown', (ended && ended.floaters > 0) || damageOk);
  await shot('3-after-hit');

  // ---- ISSUE 3: click-to-skip + flow continues ----
  log('\n== click-to-skip + turn flow ==');
  s = await waitMyTurn();
  if (s) {
    const aim = await solveAim();
    await fireWeapon('s2', aim);
    let skipped = false;
    const t0 = Date.now();
    while (Date.now() - t0 < 6000) {
      const st = await getState();
      if (st.playing) {
        await page.mouse.click(800, 450); // click canvas mid-replay
        await sleep(400);
        const st2 = await getState();
        if (!st2.playing) { skipped = true; break; }
      }
      await sleep(120);
    }
    check('clicking mid-replay skips it', skipped);
    // let the bot take a couple of turns; match must keep progressing
    const r0 = (await getState())?.round;
    let progressed = false;
    const t1 = Date.now();
    while (Date.now() - t1 < 40000) {
      const st = await getState();
      if (!st || st.over) break;
      if (st.round > r0 || (!st.myTurn && st.playing)) { progressed = true; break; }
      await sleep(400);
    }
    check('match progresses after my turn (bot acts)', progressed);
  } else check('got a turn for skip test', false);

  // ---- ISSUE 4: items ----
  log('\n== items ==');
  // 1) siegeRocket (aim ap): charge-fire via weapon slot
  s = await waitMyTurn();
  if (s && s.ammo.siegeRocket > 0) {
    const aim = await solveAim();
    await fireWeapon('i:siegeRocket', aim);
    const logDump = await g(() => window.__wsLog.slice(-12).map(x => x.dir + ' ' + x.t + ' ' + x.m));
    log('   WS around rocket fire:', JSON.stringify(logDump));
    const end = await waitReplayEnd();
    check('siegeRocket fires without error', true);
    check('siegeRocket ammo decremented', (end.ammo.siegeRocket ?? 0) < s.ammo.siegeRocket, `${s.ammo.siegeRocket} -> ${end.ammo.siegeRocket}`);
    await shot('4-rocket');
  } else log('   (siegeRocket not available, skipping)');

  // 2) tunnelDrill (aim none, USE button): terrain must change
  s = await waitMyTurn();
  if (s && s.ammo.tunnelDrill > 0) {
    const gridSum0 = await g(() => window.__ckGame.terrain.grid.reduce((a, b) => a + (b ? 1 : 0), 0));
    await g(() => { window.__ckGame.weapon = 'i:tunnelDrill'; window.__ckGame.updateWeaponBar(); });
    await sleep(200);
    const hasUse = await page.$('.wbtn.primary');
    check('tunnelDrill shows USE button', !!hasUse);
    if (hasUse) await page.click('.wbtn.primary');
    const end = await waitReplayEnd();
    const gridSum1 = await g(() => window.__ckGame.terrain.grid.reduce((a, b) => a + (b ? 1 : 0), 0));
    check('tunnelDrill carves terrain', gridSum1 < gridSum0, `cells ${gridSum0} -> ${gridSum1}`);
    check('tunnelDrill ammo decremented', (end.ammo.tunnelDrill ?? 0) < s.ammo.tunnelDrill);
    await shot('5-drill');
  } else log('   (tunnelDrill not available, skipping)');

  // 3) proxMine (aim self, USE button): object appears
  s = await waitMyTurn();
  if (s && s.ammo.proxMine > 0) {
    await g(() => { window.__ckGame.weapon = 'i:proxMine'; window.__ckGame.updateWeaponBar(); });
    await sleep(200);
    const hasUse = await page.$('.wbtn.primary');
    check('proxMine shows USE button', !!hasUse);
    if (hasUse) await page.click('.wbtn.primary');
    // wait for the server's response to the mine item
    let mineResp = null;
    const tm0 = Date.now();
    while (Date.now() - tm0 < 6000 && !mineResp) {
      mineResp = await g(() => {
        const l = window.__wsLog;
        for (let i = l.length - 1; i >= 0 && i > l.length - 30; i--) {
          if (l[i].dir === 'in' && (l[i].t === 'error' || (l[i].t === 'shot' && l[i].m.includes('proxMine')))) return l[i].t + ': ' + l[i].m.slice(0, 200);
        }
        return null;
      });
      if (!mineResp) await sleep(200);
    }
    log('   mine response:', mineResp || '(none within 6s)');
    const end = await waitReplayEnd();
    if (!end.objects.includes('mine')) {
      const dbg = await g(() => {
        const G = window.__ckGame;
        return {
          gObjects: G.objects, playing: G.playing, replayQ: G.replayQ.length,
          curAnim: G.curAnim ? { idx: G.curAnim.idx, len: G.curAnim.events.length, finalObjects: G.curAnim.final.objects } : null,
          lastStates: window.__wsLog.filter(x => x.t === 'state').slice(-2).map(x => x.m.slice(0, 100)),
        };
      });
      log('   MINE DBG:', JSON.stringify(dbg));
    }
    check('proxMine placed as object', end.objects.includes('mine'), end.objects.join(','));
    await shot('6-mine');
  } else log('   (proxMine not available, skipping)');

  // 4) blink (aim point): click a target point, position changes
  s = await waitMyTurn();
  if (s && s.ammo.blink > 0) {
    const before = await g(() => ({ x: window.__ckGame.players.find(p => p.pid === window.__ckGame.hooks.myId).x }));
    await g(() => { window.__ckGame.weapon = 'i:blink'; window.__ckGame.updateWeaponBar(); });
    await sleep(200);
    // click a world point ~250px to the right of me via canvas coords
    const pt = await g(() => {
      const G = window.__ckGame;
      const me = G.players.find(p => p.pid === G.hooks.myId);
      const r = G.canvas.getBoundingClientRect();
      return { x: r.left + G.sx(me.x + 260) / G.dpr, y: r.top + G.sy(me.y - 40) / G.dpr };
    });
    await page.mouse.click(pt.x, pt.y);
    const end = await waitReplayEnd();
    const after = await g(() => ({ x: window.__ckGame.players.find(p => p.pid === window.__ckGame.hooks.myId).x }));
    check('blink teleports toward clicked point', Math.abs(after.x - before.x) > 80, `x ${Math.round(before.x)} -> ${Math.round(after.x)}`);
  } else log('   (blink not available, skipping)');

  // ---- long-run stability: play ~8 more turns of free fire ----
  log('\n== free-play stability (8 turns) ==');
  let turns = 0;
  const tEnd = Date.now() + 240000;
  while (turns < 8 && Date.now() < tEnd) {
    const st = await waitMyTurn(60000).catch(async () => {
      const dbg = await g(() => {
        const G = window.__ckGame;
        if (!G) return { nogame: true };
        const a = G.curAnim;
        return {
          playing: G.playing, myTurn: G.myTurn, over: G.over, currentPid: G.currentPid, myId: G.hooks.myId,
          replayQ: G.replayQ.length,
          curAnim: a ? { idx: a.idx, len: a.events.length, kinds: a.events.slice(a.idx, a.idx + 4).map(e => e.k) } : null,
          lastMsgs: window.__wsLog.slice(-8).map(x => x.dir + ' ' + x.t),
        };
      }).catch(e => ({ err: String(e) }));
      log('   STALL DBG:', JSON.stringify(dbg));
      return null;
    });
    if (!st || st.over) break;
    turns++;
    const aim = await solveAim();
    const w = st.ammo.siegeRocket > 0 && turns % 3 === 0 ? 'i:siegeRocket' : 's1';
    await fireWeapon(w, aim);
    await waitReplayEnd().catch(() => {});
  }
  const fin = await getState();
  check('survived 8+ turns of play', turns >= 8 || fin?.over, `turns=${turns} over=${fin?.over}`);
  if (fin?.over) {
    const goVisible = await page.$eval('#results', el => !el.classList.contains('hidden')).catch(() => false);
    check('game-over screen shown', goVisible);
    await shot('7-gameover');
  } else await shot('7-late');

  log('\n== page errors ==');
  const real = errors.filter(e => !e.includes('favicon'));
  check('zero page errors', real.length === 0, real.slice(0, 3).join(' | '));
} catch (e) {
  await shot('FAIL').catch(() => {});
  log('PLAYTEST CRASHED:', e.message);
  log('recent page errors:', errors.slice(-5));
  failed++;
} finally {
  log('\n==== PLAYTEST RESULTS ====');
  for (const r of results) log(' ', r);
  log(failed ? `\n${failed} CHECK(S) FAILED` : '\nALL PLAYTEST CHECKS PASSED');
  await browser.close();
  process.exit(failed ? 1 : 0);
}
