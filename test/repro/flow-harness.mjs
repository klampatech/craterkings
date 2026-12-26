// EVIDENCE for bead 00a (the gameplay flow).
//
// This is the harness that the existing test/e2e.js lacks: it applies the crater
// ops to its terrain, exactly as the client does with applyCraterOps()
// (client/js/game.js:450). WITHOUT that sync the aim preview solves against
// terrain that no longer exists: measured on main, 324 shots -> 48 booms ->
// 16 damage events -> 0 deaths -> the match never ends. THAT is why
// test/e2e.js has been failing with 'match did not finish'.
//
// WITH the sync (this file) the same match kills the opponent and ends:
//   gameover {"winner":"red","reason":"damage"} - 4 deaths - 2 respawns.
//
// Usage:
//   PORT=3806 CK_DEBUG=1 node server/server.js &
//   CK_URL=ws://localhost:3806 node test/repro/flow-harness.mjs [seconds] [lives]
//   AIM_AT=feet|body   (feet = crater the ground under them, body = just damage)
import WebSocket from 'ws';
import { genTerrain, previewTrajectory } from '../../shared/sim.js';
import { CHARACTERS, WORLDS } from '../../shared/data.js';

const URL = process.env.CK_URL || 'ws://localhost:3806';
const SECS = +(process.argv[2] || 120);
const LIVES = +(process.argv[3] || 2);
const CELL = 8;

function client(name) {
  const ws = new WebSocket(URL);
  const c = { ws, name, msgs: [], handlers: {} };
  ws.on('message', (d) => {
    const m = JSON.parse(d);
    c.msgs.push(m);
    for (const h of c.handlers[m.t] || []) h(m);
  });
  c.on = (t, fn) => { (c.handlers[t] ||= []).push(fn); };
  c.send = (m) => ws.send(JSON.stringify(m));
  c.waitFor = (t, timeout = 8000) => new Promise((res, rej) => {
    const to = setTimeout(() => rej(new Error(`${c.name}: timeout waiting for ${t}`)), timeout);
    c.on(t, (m) => { clearTimeout(to); res(m); });
  });
  return c;
}

async function loadoutFor(charId, n = 6) {
  const { CHARACTERS: C, ITEMS } = await import('../../shared/data.js');
  const pool = C[charId].pool;
  const picked = [];
  for (const id of pool) {
    if (picked.length >= n) break;
    if (ITEMS[id].ultimate && picked.some(o => ITEMS[o].ultimate)) continue;
    picked.push(id);
  }
  while (picked.length < n) picked.push(pool[0]);
  return picked.slice(0, n);
}

function applyCraterOps(terrain, ops) {
  if (!ops?.length) return;
  for (const op of ops) {
    const cx = Math.floor(op.x / CELL), cy = Math.floor(op.y / CELL);
    if (cx < 0 || cy < 0 || cx >= terrain.cols || cy >= terrain.rows) continue;
    terrain.grid[cy * terrain.cols + cx] = 0;
  }
}

// aim at the foe's FEET so the shot craters the ground under them
const AIM_AT = process.env.AIM_AT || 'feet';
function aimAtFeet(terrain, wind, worldId, me, foe) {
  const ch = CHARACTERS[me.char];
  const dir = me.aimDir ?? ch.aimDir ?? 1;
  const ox = me.x + dir * 26, oy = me.y - 34;
  const opts = { ch, facing: dir, shot: 's1', forceMax: ch.forceMax };
  const band = ch.aim ? ch.aim.s1 : [5, 85];
  const targetY = AIM_AT === 'body' ? foe.y - 24 : foe.y;
  let best = { angle: 0.7, power: 65, d: 1e9 };
  for (let deg = band[0]; deg <= band[1]; deg++) {
    const rad = deg * Math.PI / 180;
    for (let p = 30; p <= 100; p += 3) {
      const pts = previewTrajectory(terrain, wind, WORLDS[worldId], ox, oy, rad, p, opts);
      let d = 1e9;
      for (let i = 0; i < pts.length; i += 2) {
        const dd = Math.hypot(pts[i] - foe.x, pts[i + 1] - targetY);
        if (dd < d) d = dd;
      }
      if (d < best.d) best = { angle: rad, power: p, d };
    }
  }
  return best;
}

(async () => {
  const a = client('alice'), b = client('bob');
  await Promise.all([new Promise(r => a.ws.on('open', r)), new Promise(r => b.ws.on('open', r))]);
  let over = null;
  a.on('gameover', m => over = m); b.on('gameover', m => over = m);
  const turnFor = { a: null, b: null };
  a.on('yourTurn', m => turnFor.a = m.pid); b.on('yourTurn', m => turnFor.b = m.pid);
  const st = { a: null, b: null };
  a.on('state', m => st.a = m); b.on('state', m => st.b = m);
  const terr = { a: null, b: null };
  let world = 'verdant';
  a.on('matchStart', m => { terr.a = genTerrain(m.match.worldId, m.match.seed, m.match.size); world = m.match.worldId; });
  b.on('matchStart', m => { terr.b = genTerrain(m.match.worldId, m.match.seed, m.match.size); world = m.match.worldId; });
  // keep BOTH terrain copies in sync with the crater ops
  const onShot = (m) => {
    for (const ev of m.events || []) {
      if (ev.k === 'terr') { applyCraterOps(terr.a, ev.ops); applyCraterOps(terr.b, ev.ops); }
    }
  };
  a.on('shot', onShot); b.on('shot', onShot);
  a.on('events', onShot); b.on('events', onShot);

  a.send({ t: 'setName', name: 'Alice' });
  a.send({ t: 'createRoom', room: { name: 'Repro', mode: 'score', size: 1, world: 'verdant', lives: LIVES } });
  const rm = await a.waitFor('room');
  b.send({ t: 'joinRoom', id: rm.room.id });
  await b.waitFor('room');
  a.send({ t: 'select', char: 'colonel', loadout: await loadoutFor('colonel') });
  b.send({ t: 'select', char: 'colonel', loadout: await loadoutFor('colonel') });
  await new Promise(res => { const h = m => { if (m.room && m.room.players.every(p => p.char)) res(); }; b.on('room', h); setTimeout(res, 5000); });
  const sA = a.waitFor('matchStart'), sB = b.waitFor('matchStart');
  a.send({ t: 'startMatch' });
  await sA; await sB;

  const shots = { a: 0, b: 0 };
  const tryFire = (c, key) => {
    const pid = turnFor[key];
    if (!pid) return;
    turnFor[key] = null;
    const m = st[key];
    if (!m) return;
    const me = m.players.find(p => p.pid === pid);
    const foe = m.players.find(p => p.pid !== pid && p.alive);
    if (!me || !foe || !terr[key]) return;
    const aim = aimAtFeet(terr[key], m.wind, world, me, foe);
    c.send({ t: 'shot', shot: 's1', angle: aim.angle, power: aim.power });
    shots[key]++;
  };

  const t0 = Date.now();
  while (!over && Date.now() - t0 < SECS * 1000) {
    tryFire(a, 'a'); tryFire(b, 'b');
    await new Promise(r => setTimeout(r, 100));
  }

  console.log('--- RESULT ---');
  console.log('gameover:', over ? JSON.stringify({ winner: over.winner, reason: over.reason }) : 'NONE (HUNG)');
  console.log('shots:', JSON.stringify(shots), 'elapsed:', Math.round((Date.now() - t0) / 1000) + 's');
  const all = [...a.msgs, ...b.msgs];
  const evs = all.filter(m => m.t === 'shot' || m.t === 'events').flatMap(m => m.events || []);
  console.log('boom events:', evs.filter(e => e.k === 'boom').length, '| dmg events:', evs.filter(e => e.k === 'dmg').length);
  console.log('die events:', JSON.stringify(evs.filter(e => e.k === 'die')));
  console.log('respawn events:', all.filter(m => m.t === 'respawn').length);
  const last = st.a || st.b;
  if (last) {
    console.log('last state — currentPid:', last.currentPid);
    for (const p of last.players) console.log(`   ${p.pid} alive=${p.alive} hp=${p.hp} lives=${p.lives} x=${p.x} y=${p.y}`);
  }
  a.ws.close(); b.ws.close();
  process.exit(over ? 0 : 1);
})();
