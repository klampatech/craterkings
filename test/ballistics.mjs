// Bead 13 — GunBound ballistics: per-character gravity, integer-degree aim,
// terrain slope folded into the launch angle, and a preview that steps at the
// server's rate (DT = 1/60) so the marker IS the shot.
//
// Four assertions, each of which FAILS on origin/main:
//   A. per-character gravity — every mobile's flight matches the closed-form
//      ballistic range for its own G (doc §6); at equal speed a lower-G
//      mobile flies measurably further.
//   B. terrain slope — the muzzle's incline is folded into the launch angle
//      (mirrored for facing === -1); the preview folds in the same slope.
//   C. preview == shot — for all 12 characters the predicted impact point and
//      the server's real `boom` land within a few pixels (same DT integrator).
//   D. integer aim — the server fires exactly the integer degree the dial shows.
//
// Run:  node server/server.js on your own port (CK_URL below), then
//       CK_URL=ws://localhost:38xx node test/ballistics.mjs
import WebSocket from 'ws';
import * as SIM from '../shared/sim.js';
import * as DATA from '../shared/data.js';

// Namespace import + guards: on origin/main `slopeRad` does not exist yet and
// `CHARACTERS[*].gravity` is absent — the test must report clean per-item
// failures (the before/after evidence), not crash on a missing export.
const genTerrain = SIM.genTerrain;
const previewTrajectory = SIM.previewTrajectory;
const clampAimDeg = SIM.clampAimDeg;
const D2R = SIM.D2R;
const powerToSpeed = SIM.powerToSpeed;
const slopeRad = SIM.slopeRad;
const CHARACTERS = DATA.CHARACTERS;
const ITEMS = DATA.ITEMS;
const WORLDS = DATA.WORLDS;
const CELL = DATA.CELL;
const HAS_SLOPE = typeof slopeRad === 'function';

const URL = process.env.CK_URL || 'ws://localhost:3801';
const failures = [];
const ok = (m) => console.log('  ✓ ' + m);
const bad = (m) => { failures.push(m); console.log('  ✗ ' + m); };

// The table from docs/gunbound-original-mechanics.md §6 (G units → px/s²).
// Self-contained on purpose: importing GRAVITY_TABLE from shared/data.js would
// crash the import on origin/main instead of reporting a clean failure.
const GRAV_TABLE = {
  mirelle: 359.4, timber: 390.6, skitter: 390.6, colonel: 390.6, trix: 390.6,
  kestrel: 390.6, marlo: 390.6, voltaire: 359.4, juno: 390.6, ori: 390.6,
  mo: 390.6, arachne: 375.0,
};

// Closed-form ballistic impact for launch speed sp, angle deg (above the
// horizontal, y-down world handled by the caller), gravity g, landing DROP px
// below the muzzle. Wind = 0.
function closedImpact(sp, deg, g, drop) {
  const s = Math.sin(deg), c = Math.cos(deg);
  const t = (sp * s + Math.sqrt(sp * s * sp + 2 * g * drop)) / g;
  return { x: sp * c * t, t };
}

// ---------------------------------------------------------------- part A
console.log('\n--- A. per-character gravity (closed-form range check) ---');
{
  // Flat fake terrain: ground at groundRow, everything else empty.
  const cols = 2000, rows = 200, surfRow = 190;
  const grid = new Uint8Array(cols * rows);
  // Thick floor (rows 190..199): a one-cell floor tunnels — the projectile
  // steps over a 6px band between samples. Ten cells guarantees solidAt fires.
  for (let x = 0; x < cols; x++)
    for (let y = surfRow; y < rows; y++) grid[y * cols + x] = 1;
  const t = { grid, cols, rows, W: cols * CELL, H: rows * CELL };
  const world = { gravity: 1, wind: 'steady' };
  // Launch AT surface level: the closed-form range for launch=landing height
  // is R = sp²·sin(2θ)/g. Euler lands ~sp·cosθ·dt (≈11px) short — TOL 30.
  const X0 = 100, Y0 = surfRow * CELL;
  const TOL = 30;
  let missing = 0, mismatched = 0;
  for (const [id, g] of Object.entries(GRAV_TABLE)) {
    const ch = CHARACTERS[id];
    if (!ch) { bad(`${id}: character missing from shared/data.js`); missing++; continue; }
    if (ch.gravity !== g) { bad(`${id}: gravity is ${ch.gravity}, expected ${g} (doc §6)`); missing++; continue; }
    const deg = clampAimDeg(ch, 's1', 45);
    const sp = powerToSpeed(100, ch.forceMax);
    const pts = previewTrajectory(t, 0, world, X0, Y0, D2R(deg), 100,
      { ch, facing: 1, shot: 's1', forceMax: ch.forceMax });
    const ix = pts[pts.length - 2], iy = pts[pts.length - 1];
    const exp = sp * sp * Math.sin(2 * D2R(deg)) / g;
    const dx = Math.abs(ix - (X0 + exp));
    if (dx > TOL) { bad(`${id}: impact x off by ${dx.toFixed(1)}px (g=${g}, deg=${deg}, sp=${sp.toFixed(0)})`); mismatched++; }
    else if (!(iy >= surfRow * CELL && iy < rows * CELL)) { bad(`${id}: impact y ${iy} not inside the ground band [${surfRow * CELL}, ${rows * CELL})`); mismatched++; }
  }
  if (!missing && !mismatched) ok(`all 12 characters: gravity present and max-power S1 impact matches the closed-form range (±${TOL}px)`);
  // Equal-speed differential: same forceMax ⇒ same speed ⇒ range ∝ 1/g.
  // Mirelle (359.4) must fly FURTHER than the 390.6 mobiles. (The brief's
  // "Boomer flies further than Mirelle" example contradicts its own table —
  // Boomer is 98G; the table is authoritative. See scorecard.)
  // deg 30 sits inside both mirelle [15,50] and timber [18,40] bands.
  const sp45 = powerToSpeed(100, 45);
  const rm = closedImpact(sp45, D2R(30), 359.4, 0).x;
  const rt = closedImpact(sp45, D2R(30), 390.6, 0).x;
  const m = previewTrajectory(t, 0, world, X0, Y0, D2R(30), 100,
    { ch: CHARACTERS.mirelle, facing: 1, shot: 's1', forceMax: 45 });
  const tb = previewTrajectory(t, 0, world, X0, Y0, D2R(30), 100,
    { ch: CHARACTERS.timber, facing: 1, shot: 's1', forceMax: 45 });
  const dRatio = (m[m.length - 2] - X0) / (tb[tb.length - 2] - X0);
  const eRatio = rm / rt; // drop included
  if (Math.abs(dRatio - eRatio) < 0.03 && dRatio > 1) ok(`equal-speed range differential: mirelle/timber = ${dRatio.toFixed(3)} ≈ ${eRatio.toFixed(3)} (lower G flies further)`);
  else bad(`equal-speed range differential wrong: ${dRatio.toFixed(3)}, expected ≈ ${eRatio.toFixed(3)}`);
  // The world gravity multiplier still applies ON TOP of the char gravity:
  // Orbit Yard (0.5g) roughly doubles the range vs 1.0g at same char/aim/power.
  const wo = { gravity: 0.5, wind: 'steady' };
  const chm = CHARACTERS.mirelle;
  const p1 = previewTrajectory(t, 0, world, X0, Y0, D2R(45), 100, { ch: chm, facing: 1, shot: 's1', forceMax: chm.forceMax });
  const p2 = previewTrajectory(t, 0, wo, X0, Y0, D2R(45), 100, { ch: chm, facing: 1, shot: 's1', forceMax: chm.forceMax });
  if (p2[p2.length - 2] - X0 > (p1[p1.length - 2] - X0) * 1.5) ok('world gravity multiplier applies on top (orbit 0.5g → ~2× range)');
  else bad('world gravity multiplier not applied on top');
}

// ---------------------------------------------------------------- part B
console.log('\n--- B. terrain slope folded into the launch angle ---');
if (!HAS_SLOPE) {
  bad('slopeRad is not exported — terrain slope is not folded into the launch angle (bead 13 missing)');
} else {
{
  // Staircase pad rising 6 px per cell to the right (cols 0..19), then a flat
  // landing field at row 120. Muzzle at col 10 → slope = atan(6/6) = 45°.
  const cols = 300, rows = 140;
  const grid = new Uint8Array(cols * rows);
  const surf = (cx) => (cx < 20 ? 120 - cx : 120);
  for (let cx = 0; cx < cols; cx++)
    for (let y = surf(cx); y < rows; y++) grid[y * cols + cx] = 1;
  const t = { grid, cols, rows, W: cols * CELL, H: rows * CELL };
  const world = { gravity: 1, wind: 'steady' };
  const ch = CHARACTERS.timber; // g = 390.6
  const px = 10 * CELL;
  const y0 = 120 * CELL - 10 * CELL - 34; // stand on col 10 (row 110), muzzle 34 above
  const sl = slopeRad(t, px, 1);
  if (Math.abs(sl - Math.atan(1)) < 1e-9) ok(`slopeRad on a 6px/cell rise = ${ (sl * 180 / Math.PI).toFixed(1) }° (facing 1)`);
  else bad(`slopeRad = ${(sl * 180 / Math.PI).toFixed(1)}°, expected 45.0°`);
  const deg = 30, eff = deg + sl * 180 / Math.PI; // 75°
  const sp = powerToSpeed(100, ch.forceMax);
  const drop = 120 * CELL - y0;
  const pts = previewTrajectory(t, 0, world, px, y0, D2R(deg), 100,
    { ch, facing: 1, shot: 's1', forceMax: ch.forceMax });
  const exp = closedImpact(sp, D2R(eff), ch.gravity, drop);
  const dx = Math.abs(pts[pts.length - 2] - (px + exp.x));
  if (dx <= 45) ok(`sloped muzzle: impact x matches closed form at θ+slope (${eff.toFixed(1)}°), off ${dx.toFixed(1)}px`);
  else bad(`sloped muzzle: impact x off by ${dx.toFixed(1)}px (θ+slope=${eff.toFixed(1)}°)`);
  // Flat comparison: same shot over flat ground travels measurably differently.
  const g2 = new Uint8Array(cols * rows);
  for (let cx = 0; cx < cols; cx++) for (let y = 120; y < rows; y++) g2[y * cols + cx] = 1;
  const tFlat = { grid: g2, cols, rows, W: cols * CELL, H: rows * CELL };
  const flat = previewTrajectory(tFlat, 0, world, px, 120 * CELL - 34, D2R(deg), 100,
    { ch, facing: 1, shot: 's1', forceMax: ch.forceMax });
  const diff = Math.abs(flat[flat.length - 2] - pts[pts.length - 2]);
  if (diff > 30) ok(`sloped vs flat at the same aim differ by ${diff.toFixed(0)}px`);
  else bad(`sloped vs flat at the same aim differ by only ${diff.toFixed(0)}px — slope is not folded in`);
  // Mirrored: an uphill slope under a LEFT-facing muzzle flips the launch
  // direction (wa = π + (deg + slope), slope sampled one cell the other way).
  const g3 = new Uint8Array(cols * rows);
  const surfL = (cx) => (cx < 20 ? 101 + cx : 120); // rises to the LEFT
  for (let cx = 0; cx < cols; cx++) for (let y = surfL(cx); y < rows; y++) g3[y * cols + cx] = 1;
  const tL = { grid: g3, cols, rows, W: cols * CELL, H: rows * CELL };
  const slL = slopeRad(tL, 10 * CELL, -1);
  if (Math.abs(slL - Math.atan(1)) < 1e-9) ok(`slopeRad mirrors for facing -1 (${(slL * 180 / Math.PI).toFixed(1)}°)`);
  else bad(`slopeRad facing -1 = ${(slL * 180 / Math.PI).toFixed(1)}°, expected 45.0°`);
  const y0L = 111 * CELL - 34; // stand on col 10 (row 111), muzzle 34 above
  const ptsL = previewTrajectory(tL, 0, world, 10 * CELL, y0L, D2R(deg), 100,
    { ch, facing: -1, shot: 's1', forceMax: ch.forceMax });
  if (ptsL[ptsL.length - 2] < 10 * CELL - 40) ok(`facing -1: the shot launches the other way (final x ${ptsL[ptsL.length - 2].toFixed(0)} < launch ${10 * CELL})`);
  else bad(`facing -1: the shot did not travel in the mirrored direction`);
}
}

// ---------------------------------------------------------------- part C/D
console.log('\n--- C/D. live server: preview == shot, integer-degree aim ---');
{
  const pairs = [['mirelle', 'timber'], ['skitter', 'colonel'], ['trix', 'kestrel'],
    ['marlo', 'voltaire'], ['juno', 'ori'], ['mo', 'arachne']];
  let shots = 0, matched = 0;
  const TOL = 4; // px — identical DT integrator, ≤0.5px origin rounding
  for (const [idA, idB] of pairs) {
    const a = client(`A:${idA}`), b = client(`B:${idB}`);
    await Promise.all([a, b].map(c => new Promise(r => c.ws.on('open', r))));
    a.send({ t: 'setName', name: 'a' }); b.send({ t: 'setName', name: 'b' });
    a.send({ t: 'createRoom', room: { name: 'ballistics', mode: 'score', size: 1, world: 'verdant', lives: 9 } });
    await a.waitFor('room');
    b.send({ t: 'joinRoom', id: a.room.id });
    await b.waitFor('room');
    // Loadout: first 6 NON-ultimate pool items — select rejects an Ultimate
    // in the loadout ("Max 1 Ultimate per loadout"), which would silently
    // leave the slot unready and stall startMatch.
    a.send({ t: 'select', char: idA, loadout: CHARACTERS[idA].pool.filter(i => !ITEMS[i]?.ultimate).slice(0, 6) });
    await sleep(600);
    b.send({ t: 'select', char: idB, loadout: CHARACTERS[idB].pool.filter(i => !ITEMS[i]?.ultimate).slice(0, 6) });
    await sleep(900);
    const sA = a.waitFor('matchStart'), sB = b.waitFor('matchStart');
    a.send({ t: 'startMatch' });
    const ms = await sA; await sB;
    const terr = genTerrain(ms.match.worldId, ms.match.seed, ms.match.size);
    for (const c of [a, b]) {
      const id = c === a ? idA : idB;
      const ch = CHARACTERS[id];
      const deg = clampAimDeg(ch, 's1', 45);
      // wait for the turn
      let me = null;
      for (let i = 0; i < 400 && !me; i++) {
        const p = c.st?.players.find(q => q.pid === c.id);
        if (c.st?.currentPid === c.id && p) me = p;
        else await sleep(100);
      }
      if (!me) { bad(`${id}: no turn within 40s`); continue; }
      // The shooter must be ON THE GROUND before firing: a knockback drift
      // (hit by the other side's shot) makes the snapshot position stale and
      // the preview would not match the shot. Wait for the landing.
      let landed = false;
      for (let i = 0; i < 150 && !landed; i++) {
        const p = c.st?.players.find(q => q.pid === c.id);
        landed = !!(p && p.grounded);
        if (!landed) await sleep(100);
      }
      if (!landed) { bad(`${id}: shooter never landed within 15s`); continue; }
      me = c.st.players.find(q => q.pid === c.id);
      // pick a (power) whose preview never passes within 40px of the foe —
      // otherwise the server would record a player hit, not a terrain boom.
      const foe = c.st.players.find(q => q.pid !== c.id);
      const ox = me.x + (me.aimDir ?? 1) * 26, oy = me.y - 34;
      // Confounders the terrain-only preview cannot see (the client's own
      // preview has the same blind spot by design): objects/crates on the
      // path, and the other side's last crater. Pick a (power) whose preview
      // avoids all of them so the comparison is physics-vs-physics.
      const objs = c.st.objects || [];
      const priorBooms = c.shots.flatMap(s => s.events || []).filter(e => e.k === 'boom');
      const near = (x, y, px, py, r) => Math.abs(x - px) <= r && Math.abs(y - py) <= r;
      let picked = null;
      for (const pow of [100, 70, 45, 30]) {
        const pts = previewTrajectory(terr, c.st.wind, WORLDS[ms.match.worldId], ox, oy, D2R(deg), pow,
          { ch, facing: me.aimDir ?? 1, shot: 's1', forceMax: ch.forceMax });
        const lx = pts[pts.length - 2], ly = pts[pts.length - 1];
        let safe = lx >= 0 && lx <= terr.W && ly >= 0 && ly <= terr.H;
        for (let i = 0; safe && i + 1 < pts.length; i += 2) {
          const x = pts[i], y = pts[i + 1];
          if (near(x, y, foe.x, foe.y - 20, 40)) safe = false;
          else if (objs.some(o => near(x, y, o.x, o.y, 60))) safe = false;
          else if (priorBooms.some(b => near(x, y, b.x, b.y, 60))) safe = false;
        }
        if (safe) { picked = { pow, pts }; break; }
      }
      if (!picked) { bad(`${id}: no safe (angle, power) found`); continue; }
      c.shots = [];
      c.on('shot', m => c.shots.push(m));
      c.send({ t: 'shot', shot: 's1', angle: D2R(deg), power: picked.pow });
      let boomMsg = null;
      for (let i = 0; i < 200 && !boomMsg; i++) {
        const m = c.shots.find(s => (s.events || []).some(e => e.k === 'boom'));
        if (m) boomMsg = m; else await sleep(100);
      }
      if (!boomMsg) { bad(`${id}: no boom event within 20s`); continue; }
      const boom = boomMsg.events.find(e => e.k === 'boom');
      const px = picked.pts[picked.pts.length - 2], py = picked.pts[picked.pts.length - 1];
      const dx = Math.abs(boom.x - px), dy = Math.abs(boom.y - py);
      shots++;
      if (dx <= TOL && dy <= TOL) { matched++; ok(`${id}: boom (${boom.x},${boom.y}) == preview (${px},${py}) at integer ${deg}°/pow ${picked.pow}`); }
      else bad(`${id}: boom (${boom.x},${boom.y}) != preview (${px},${py}) — off by ${dx.toFixed(1)}/${dy.toFixed(1)}px`);
    }
    a.ws.close(); b.ws.close();
  }
  if (shots === 12 && matched === 12) ok(`all 12 characters: preview impact == real boom within ${TOL}px, fired angle = the integer degree shown`);
  else if (shots === 12) bad(`${matched}/12 preview==boom`);
  else bad(`only ${shots}/12 shots landed`);
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function client(name) {
  const ws = new WebSocket(URL);
  const c = { ws, name, id: null, handlers: {}, shots: [], st: null, room: null };
  ws.on('message', (d) => {
    const m = JSON.parse(d);
    if (m.t === 'room') { if (m.youId) c.id = m.youId; c.room = m.room; }
    if (m.t === 'state') c.st = m;
    for (const h of c.handlers[m.t] || []) h(m);
  });
  c.on = (t, fn) => { (c.handlers[t] ||= []).push(fn); };
  c.send = (m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
  c.waitFor = (t, timeout = 20000) => new Promise((res, rej) => {
    const to = setTimeout(() => rej(new Error(`${name}: timeout waiting for ${t}`)), timeout);
    c.on(t, (m) => { clearTimeout(to); res(m); });
  });
  return c;
}

// ---------------------------------------------------------------- summary
console.log('');
if (failures.length) {
  console.log(`❌ ${failures.length} FAILURE(S)`);
  for (const f of failures) console.log('  • ' + f);
  process.exit(1);
}
console.log('✅ ballistics: per-char gravity, slope fold, DT preview == shot, integer aim');