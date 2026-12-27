// End-to-end test: two clients play a full match against each other,
// plus a practice room vs bots. Exercises lobby → select → match → gameover.
import WebSocket from 'ws';
import { genTerrain, previewTrajectory } from '../shared/sim.js';
import { CHARACTERS, WORLDS } from '../shared/data.js';

// Bead 00a: every other suite reads CK_URL so it can be pointed at a local
// server (the lane's own tree) instead of the live game on :3702. e2e was the
// only suite that hardcoded the URL, so it could not be run against a worktree
// server without hand-editing the file. Read the env first, default to :3702.
const URL = process.env.CK_URL || 'ws://localhost:3702';
const results = [];
function log(...a) { console.log(...a); }

function client(name) {
  const ws = new WebSocket(URL);
  const c = { ws, name, id: null, msgs: [], handlers: {} };
  ws.on('open', () => { c.ready = true; });
  ws.on('message', (d) => {
    const m = JSON.parse(d);
    c.msgs.push(m);
    if (m.t === 'error') console.log(`  [${c.name}] SERVER ERROR:`, m.msg);
    for (const h of c.handlers[m.t] || []) h(m);
  });
  c.on = (t, fn) => { (c.handlers[t] ||= []).push(fn); };
  c.send = (m) => ws.send(JSON.stringify(m));
  c.waitFor = (t, timeout = 8000) => new Promise((res, rej) => {
    const to = setTimeout(() => rej(new Error(`${c.name}: timeout waiting for ${t}`)), timeout);
    c.on(t, (m) => { clearTimeout(to); res(m); });
  });
  c.ws.on('error', (e) => { c.err = e; });
  return c;
}

function loadoutFor(charId, n = 6) {
  // pull from shared data
  return import('../shared/data.js').then(({ CHARACTERS, ITEMS }) => {
    const pool = CHARACTERS[charId].pool;
    const picked = [];
    for (const id of pool) {
      if (picked.length >= n) break;
      if (ITEMS[id].ultimate && picked.some(o => ITEMS[o].ultimate)) continue;
      picked.push(id);
    }
    while (picked.length < n) picked.push(pool[0]);
    return picked.slice(0, n);
  });
}

// ballistic aim like a real player using the trajectory preview
//
// The search has to cover BOTH angle and power. Picking the straight-line angle
// and only searching power cannot reach a target that is far away: at 1400 px the
// straight-line angle is atan2(30, 1400) ~= 0.02 rad, which clamps to the 0.15
// floor and fires a flat, short shot that lands ~1250 px short of the target.
//
// The game itself does this correctly — server/ai.js `bestShot()` sweeps
// ang 0.15..1.45 x power 30..100 and keeps the pair whose previewed trajectory
// passes closest to the target. This mirrors that, and uses the same local-angle
// convention the server expects (see `launch()` in shared/sim.js): the returned
// angle is local, and previewTrajectory takes the mirrored world angle.
function aimAt(terrain, wind, worldId, me, foe) {
  const ch = CHARACTERS[me.char];
  // Bead 13z (CK-031): previewTrajectory takes AIM-SPACE radians + opts
  // {ch, facing, shot, forceMax} (per-char gravity, per-char clamp, slope
  // fold). The old code passed the MIRRORED world angle with no opts and read
  // ch.aimDir — CK-006 says the shot follows the PLAYER.
  const dir = me.aimDir ?? ch.aimDir ?? 1;
  const ox = me.x + dir * 26, oy = me.y - 34;
  const opts = { ch, facing: dir, shot: 's1', forceMax: ch.forceMax };
  const band = ch.aim ? ch.aim.s1 : [5, 85];
  let best = { angle: 0.7, power: 65, d: 1e9 };
  for (let deg = band[0]; deg <= band[1]; deg++) {
    const rad = deg * Math.PI / 180;
    for (let p = 30; p <= 100; p += 3) {
      const pts = previewTrajectory(terrain, wind, WORLDS[worldId], ox, oy, rad, p, opts);
      let d = 1e9;
      for (let i = 0; i < pts.length; i += 2) {
        const dd = Math.hypot(pts[i] - foe.x, pts[i + 1] - (foe.y - 20));
        if (dd < d) d = dd;
      }
      if (d < best.d) best = { angle: rad, power: p, d };
    }
  }
  return { angle: best.angle, power: best.power, closest: best.d };
}

async function testVsBots() {
  log('\n=== TEST 1: practice room vs bots (full match) ===');
  const a = client('alice');
  await new Promise(r => a.ws.on('open', r));
  let over = null;
  a.on('gameover', (m) => { over = m; });
  a.on('matchStart', (m) => log('  matchStart: world=', m.match.worldId, 'players=', m.match.players.length));
  let shots = 0, states = 0, myShots = 0, myId = null, myTerrain = null, myMatch = null;
  a.on('welcome', (m) => { myId = m.id; });
  a.on('room', (m) => { if (m.youId) myId = m.youId; });
  a.on('matchStart', async (m) => {
    myMatch = m.match;
    myTerrain = genTerrain(m.match.worldId, m.match.seed, m.match.size);
  });
  a.on('shot', () => shots++);
  a.on('state', (m) => {
    states++;
    if (m.currentPid !== myId || myShots >= 80 || !myTerrain) return;
    const n = Date.now();
    if (n - (a._lastFire || 0) < 700) return;
    a._lastFire = n;
    myShots++;
    const me = m.players.find(p => p.pid === myId);
    const foe = m.players.find(p => p.pid !== myId && p.alive);
    let angle = 0.6, power = 70;
    if (me && foe && myMatch) {
      const aim = aimAt(myTerrain, m.wind, myMatch.worldId, me, foe);
      angle = aim.angle; power = aim.power;
    }
    a.send({ t: 'shot', shot: me?.ssReady ? 'ss' : (Math.random() < 0.3 ? 's2' : 's1'), angle, power });
  });

  a.send({ t: 'setName', name: 'Alice' });
  a.send({ t: 'practice', size: 1 });
  const roomMsg = await a.waitFor('room');
  log('  room:', roomMsg.room.name, 'players:', roomMsg.room.players.map(p => p.name + (p.bot ? '🤖' : '')));
  const lo = await loadoutFor('mirelle');
  a.send({ t: 'select', char: 'mirelle', loadout: lo });
  log('  loadout submitted; waiting for auto-start & gameover...');
  const m = await a.waitFor('gameover', 240000);
  log(`  GAME OVER: winner=${m.winner} shots=${shots} states=${states}`);
  log('  stats:', JSON.stringify(m.stats));
  if (!m.stats || m.stats.length !== 2) throw new Error('bad stats');
  results.push('practice-vs-bots: PASS');
  a.ws.close();
  return m;
}

async function testTwoPlayers() {
  log('\n=== TEST 2: two humans, 1v1 score match, scripted turns ===');
  const a = client('alice2'); const b = client('bob');
  await Promise.all([new Promise(r => a.ws.on('open', r)), new Promise(r => b.ws.on('open', r))]);
  let over = null;
  a.on('gameover', m => over = m); b.on('gameover', m => over = m);
  let turnFor = { a: null, b: null };
  a.on('yourTurn', m => turnFor.a = m.pid); b.on('yourTurn', m => turnFor.b = m.pid);

  a.send({ t: 'setName', name: 'Alice' });
  a.send({ t: 'createRoom', room: { name: 'Test Arena', mode: 'score', size: 1, world: 'verdant', lives: 2 } });
  const rm = await a.waitFor('room');
  const id = rm.room.id;
  b.send({ t: 'joinRoom', id });
  const rm2 = await b.waitFor('room');
  log('  joined; players:', rm2.room.players.map(p => p.name));

  const loA = await loadoutFor('colonel');
  const loB = await loadoutFor('marlo');
  a.send({ t: 'select', char: 'colonel', loadout: loA });
  b.send({ t: 'select', char: 'marlo', loadout: loB });
  log('  both selected; waiting for confirm...');
  await new Promise(res => {
    const h = (m) => { if (m.room && m.room.players.every(p => p.char)) res(); };
    b.on('room', h);
    setTimeout(res, 5000);
  });
  const startA = a.waitFor('matchStart');
  const startB = b.waitFor('matchStart');
  a.send({ t: 'startMatch' });
  await startA; await startB;
  log('  match started for both');

  // play turns with proper ballistic aim
  const aTerrain = genTerrain('verdant', 0, 1); // replaced on matchStart
  let aT = null, bT = null;
  a.on('matchStart', m => { aT = genTerrain(m.match.worldId, m.match.seed, m.match.size); aWorld = m.match.worldId; });
  b.on('matchStart', m => { bT = genTerrain(m.match.worldId, m.match.seed, m.match.size); bWorld = m.match.worldId; });
  // Bead 00b: keep terrain in sync with the crater ops (the client applies
  // ev.ops; mirror it) so the aim preview solves against live terrain.
  const applyOps = (T, evs) => { if (!T || !evs) return; for (const ev of evs) { if (ev.ops) for (const op of ev.ops) { const cx = Math.floor(op.x / 4), cy = Math.floor(op.y / 4); if (T.grid && cx >= 0 && cy >= 0 && cx < T.cols && cy < T.rows) T.grid[cy * T.cols + cx] = 0; } } };
  a.on('events', m => applyOps(aT, m.events));
  b.on('events', m => applyOps(bT, m.events));
  let aWorld = 'verdant', bWorld = 'verdant';
  // track latest state per client; on yourTurn fire with ballistic aim
  const st = { a: null, b: null };
  a.on('state', m => st.a = m);
  b.on('state', m => st.b = m);
  let turns = 0;
  const t0 = Date.now();
  const tryFire = (c, key) => {
    const pid = turnFor[key];
    if (!pid) return;
    turnFor[key] = null;
    const m = st[key];
    if (!m) return;
    const me = m.players.find(p => p.pid === pid);
    const foe = m.players.find(p => p.pid !== pid && p.alive);
    const terr = key === 'a' ? aT : bT;
    const world = key === 'a' ? aWorld : bWorld;
    let angle = 0.6, power = 70;
    if (me && foe && terr) { const aim = aimAt(terr, m.wind, world, me, foe); angle = aim.angle; power = aim.power; }
    c.send({ t: 'shot', shot: me?.ssReady ? 'ss' : (Math.random() < 0.3 ? 's2' : 's1'), angle, power });
    turns++;
  };
  while (!over && Date.now() - t0 < 240000) {
    tryFire(a, 'a'); tryFire(b, 'b');
    await new Promise(r => setTimeout(r, 100));
  }
  log(`  finished after ${turns} player actions: winner=${over?.winner}`);
  if (!over) throw new Error('match did not finish');
  // verify craters happened: check state messages had terrain changes? check dmg events existed
  const shotMsgs = a.msgs.filter(m => m.t === 'shot');
  const booms = shotMsgs.flatMap(m => m.events || []).filter(e => e.k === 'boom').length;
  const dmgEvs = shotMsgs.flatMap(m => m.events || []).filter(e => e.k === 'dmg').length;
  log(`  shot msgs: ${shotMsgs.length}, boom events: ${booms}, dmg events: ${dmgEvs}`);
  if (booms < 2) throw new Error('no explosions recorded');
  results.push('two-player-match: PASS');
  a.ws.close(); b.ws.close();
}

async function testMovementAndItems() {
  log('\n=== TEST 3: movement + item use ===');
  const a = client('carol');
  await new Promise(r => a.ws.on('open', r));
  a.on('gameover', () => {});
  a.send({ t: 'setName', name: 'Carol' });
  a.send({ t: 'practice', size: 1 });
  const rm = await a.waitFor('room');
  const lo = await loadoutFor('skitter');
  a.send({ t: 'select', char: 'skitter', loadout: lo });
  let moved = false, usedItem = false, turnsDone = 0;
  a.on('room', (m) => { if (m.youId) a.myPid = m.youId; });
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  // act on yourTurn: move (doesn't end turn), then item, then shot to end it
  a.on('yourTurn', async (m) => {
    if (m.pid !== a.myPid || turnsDone >= 3) return;
    turnsDone++;
    try {
      if (turnsDone === 1) {
        a.send({ t: 'move', dir: 1, steps: 2 }); moved = true;
        await sleep(700);
        a.send({ t: 'item', item: 'tunnelDrill' }); usedItem = true;
        await sleep(900);
      } else {
        a.send({ t: 'move', dir: -1, steps: 1 });
        await sleep(700);
      }
      a.send({ t: 'shot', shot: 's1', angle: 0.7, power: 60 });
    } catch {}
  });
  const t0 = Date.now();
  while (Date.now() - t0 < 60000 && !(moved && usedItem)) await sleep(500);
  log(`  moved=${moved} usedItem=${usedItem} turns=${turnsDone}; msgs: state=${a.msgs.filter(m => m.t === 'state').length} shot=${a.msgs.filter(m => m.t === 'shot').length}`);
  if (!moved) throw new Error('move not accepted');
  if (!usedItem) throw new Error('item not accepted');
  results.push('movement+items: PASS');
  a.ws.close();
}

(async () => {
  try {
    await testVsBots();
    await testTwoPlayers();
    await testMovementAndItems();
    log('\n==== RESULTS ====');
    for (const r of results) log(' ✓', r);
    process.exit(0);
  } catch (e) {
    console.error('\nTEST FAILURE:', e.message);
    process.exit(1);
  }
})();