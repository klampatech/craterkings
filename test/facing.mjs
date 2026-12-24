// Regression test: the shot must leave the PLAYER's aim direction, and the player
// must be able to change it.
//
// The bug (CK-006, a P0): `shared/sim.js` launched the shot with the CHARACTER's
// constant `ch.aimDir`. Ten of the twelve characters carry `aimDir = 1`, so they
// fired right forever. In a 1v1 the blue-side player was physically unable to
// damage the red-side player — the shot launched the wrong way — and the match
// could never end.
//
// This test asserts:
//   1. both sides spawn aiming at each other (red +1, blue -1);
//   2. the blue side can actually damage the red side  <- fails without the fix;
//   3. the `face` action flips the aim direction mid-turn;
//   4. turning costs no stamina and does not end the turn;
//   5. moving does not change where you face.
//
// Run:  node test/facing.mjs
// Exits non-zero if any invariant fails.
import WebSocket from 'ws';
import { genTerrain, previewTrajectory } from '../shared/sim.js';
import { CHARACTERS, WORLDS } from '../shared/data.js';

const URL = process.env.CK_URL || 'ws://localhost:3702';
const failures = [];
const ok = (m) => console.log('  ✓ ' + m);
const bad = (m) => { failures.push(m); console.log('  ✗ ' + m); };

function client(name) {
  const ws = new WebSocket(URL);
  const c = { ws, name, id: null, handlers: {} };
  ws.on('message', (d) => {
    const m = JSON.parse(d);
    for (const h of c.handlers[m.t] || []) h(m);
  });
  c.on = (t, fn) => { (c.handlers[t] ||= []).push(fn); };
  c.send = (m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
  c.waitFor = (t, timeout = 15000) => new Promise((res, rej) => {
    const to = setTimeout(() => rej(new Error(`${name}: timeout waiting for ${t}`)), timeout);
    c.on(t, (m) => { clearTimeout(to); res(m); });
  });
  return c;
}

// Best (angle, power) whose previewed trajectory passes closest to the target,
// searched over BOTH angle and power — the same approach server/ai.js uses.
function aimAt(terrain, wind, worldId, me, foe) {
  const aimDir = me.aimDir ?? me.facing ?? 1;
  const ox = me.x + aimDir * 26, oy = me.y - 34;
  const toWorld = (a) => (aimDir === 1 ? -a : Math.PI + a);
  let best = { angle: 0.7, power: 65, d: 1e9 };
  for (let ang = 0.15; ang <= 1.45; ang += 0.06) {
    for (let p = 30; p <= 100; p += 3) {
      const pts = previewTrajectory(terrain, wind, WORLDS[worldId], ox, oy, ang, p, { ch: CHARACTERS[me.char], facing: aimDir, shot: 's1', forceMax: CHARACTERS[me.char].forceMax });
      let d = 1e9;
      for (let i = 0; i < pts.length; i += 2) {
        const dd = Math.hypot(pts[i] - foe.x, pts[i + 1] - (foe.y - 20));
        if (dd < d) d = dd;
      }
      if (d < best.d) best = { angle: ang, power: p, d };
    }
  }
  return best;
}

const a = client('red');
const b = client('blue');
// damage RECEIVED per side. The 'shot' message's player list carries no `team`,
// so the team is resolved from the state snapshot instead.
const took = { red: 0, blue: 0 };
const teamOf = new Map();
for (const c of [a, b]) {
  c.on('welcome', m => { c.connId = m.id; });
  c.on('room', m => { if (m.youId) c.id = m.youId; c.room = m.room; });
  c.on('state', m => {
    c.st = m;
    for (const p of m.players || []) if (p.team) teamOf.set(p.pid, p.team);
  });
  c.on('shot', m => {
    if (c !== a) return; // both clients get the same broadcast — count once
    for (const e of m.events || []) {
      if (e.k !== 'dmg') continue;
      const team = teamOf.get(e.pid);
      if (team === 'red') took.red += e.amount;
      else if (team === 'blue') took.blue += e.amount;
    }
  });
  c.on('gameover', m => { c.over = m; });
  c.on('error', m => { c.errs = (c.errs || 0) + 1; c.lastErr = m.msg; });
}
await Promise.all([a, b].map(c => new Promise(r => c.ws.on('open', r))));

a.send({ t: 'setName', name: 'red' });
b.send({ t: 'setName', name: 'blue' });
a.send({ t: 'createRoom', room: { name: 'facing', mode: 'score', size: 1, world: 'verdant', lives: 9 } });
await a.waitFor('room');
b.send({ t: 'joinRoom', id: a.room.id });
await b.waitFor('room');

// Loadouts must come from each character's own pool (shared/data.js).
a.send({ t: 'select', char: 'colonel', loadout: ['siegeRocket', 'lobber', 'hailburst', 'fuseStick', 'proxMine', 'glideCloth'] });
await new Promise(r => setTimeout(r, 600));
b.send({ t: 'select', char: 'marlo', loadout: ['proxMine', 'burrowFerrets', 'seekerRocket', 'woolWalker', 'skyWool', 'lobber'] });
await new Promise(r => setTimeout(r, 900));
const startA = a.waitFor('matchStart');
const startB = b.waitFor('matchStart');
a.send({ t: 'startMatch' });
const ms = await startA;
await startB;
const terr = genTerrain(ms.match.worldId, ms.match.seed, ms.match.size);

console.log('\n--- 1. both sides spawn aiming at each other ---');
await new Promise(r => setTimeout(r, 1200));
const st0 = a.st;
const red = st0.players.find(p => p.team === 'red');
const blue = st0.players.find(p => p.team === 'blue');
if (!red || !blue) {
  bad('could not read both players from the state snapshot');
} else {
  const redAim = red.aimDir ?? red.facing;
  const blueAim = blue.aimDir ?? blue.facing;
  if (redAim !== 1) bad(`red side spawns aiming ${redAim}, expected 1 (right, at the enemy)`);
  else ok('red side spawns aiming right');
  if (blueAim !== -1) bad(`blue side spawns aiming ${blueAim}, expected -1 (left, at the enemy)`);
  else ok('blue side spawns aiming left');
}

console.log('\n--- 2. the blue side can damage the red side ---');
// Fire from whichever side is up, using that player's own aim direction.
for (let turn = 0; turn < 12; turn++) {
  const shooter = a.st?.currentPid === a.id ? a : b;
  const m = shooter.st;
  if (!m) break;
  const me = m.players.find(p => p.pid === shooter.id);
  const foe = m.players.find(p => p.pid !== shooter.id && p.alive);
  if (!me || !foe) break;
  const aim = aimAt(terr, m.wind, ms.match.worldId, me, foe);
  shooter.send({ t: 'shot', shot: 's1', angle: aim.angle, power: aim.power });
  await new Promise(r => setTimeout(r, 1400));
  if (took.red > 0 && took.blue > 0) break;
}
if (took.red > 0) ok(`the blue side damaged the red side (${took.red} damage)`);
else bad('the blue side could not land a single point of damage on the red side — this is the CK-006 P0');
if (took.blue > 0) ok(`the red side damaged the blue side (${took.blue} damage)`);
else bad('the red side could not land a single point of damage on the blue side');

console.log('\n--- 3. the face action flips the aim direction ---');
// Wait for a turn, then turn and read the state back.
let turnOwner = null;
for (let i = 0; i < 40 && !turnOwner; i++) {
  if (a.st?.currentPid === a.id) turnOwner = a;
  else if (b.st?.currentPid === b.id) turnOwner = b;
  else await new Promise(r => setTimeout(r, 100));
}
if (!turnOwner) {
  bad('no turn came up within 4s');
} else {
  const before = turnOwner.st.players.find(p => p.pid === turnOwner.id);
  const beforeAim = before?.aimDir ?? before?.facing;
  const beforeStamina = before?.stamina;
  turnOwner.send({ t: 'face', dir: beforeAim >= 0 ? -1 : 1 });
  await new Promise(r => setTimeout(r, 700));
  const after = turnOwner.st.players.find(p => p.pid === turnOwner.id);
  const afterAim = after?.aimDir ?? after?.facing;
  if (afterAim === -beforeAim) ok(`turning flipped the aim direction ${beforeAim} → ${afterAim}`);
  else bad(`turning did not flip the aim direction (was ${beforeAim}, now ${afterAim})`);
  if (after?.stamina === beforeStamina) ok('turning cost no stamina');
  else bad(`turning changed stamina (${beforeStamina} → ${after?.stamina})`);
  if (turnOwner.st.currentPid === turnOwner.id) ok('turning did not end the turn');
  else bad('turning ended the turn');
}

console.log('\n--- 4. moving does not change where you face ---');
{
  let mover = null;
  for (let i = 0; i < 40 && !mover; i++) {
    if (a.st?.currentPid === a.id) mover = a;
    else if (b.st?.currentPid === b.id) mover = b;
    else await new Promise(r => setTimeout(r, 100));
  }
  if (!mover) {
    bad('no turn came up within 4s');
  } else {
    const before = mover.st.players.find(p => p.pid === mover.id);
    const beforeAim = before?.aimDir ?? before?.facing;
    mover.send({ t: 'move', dir: beforeAim >= 0 ? -1 : 1, steps: 1 });
    await new Promise(r => setTimeout(r, 700));
    const after = mover.st.players.find(p => p.pid === mover.id);
    const afterAim = after?.aimDir ?? after?.facing;
    if (afterAim === beforeAim) ok(`moving left did not change the aim direction (still ${afterAim})`);
    else bad(`moving changed the aim direction (${beforeAim} → ${afterAim}) — the turn would be undone`);
  }
}

a.ws.close(); b.ws.close();

console.log('');
if (failures.length) {
  console.log(`❌ ${failures.length} FAILURE(S)`);
  for (const f of failures) console.log('  • ' + f);
  process.exit(1);
}
console.log('✅ the shot follows the player, and the player can turn');
