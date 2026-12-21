// Regression: Super Shots must only explode their OWN projectiles.
//
// Bug (fixed): runSS parked its projectile list on ctx._ssProjs, which survives
// across runSS calls because Match.ctx() only resets `events`. So every later
// Super Shot re-flew AND re-resolved the impacts of all previous SS projectiles,
// re-exploding them every turn. explode()/carveCircle()/craterLog grew without
// bound -> runaway CPU -> the whole server event loop stalled (observed in a
// 12-character playthrough: a bot fired an SS, then the server pinned one core).
//
// This test reuses ONE ctx across many SS calls (the real-match condition the
// per-action fuzzer never hit) and restores pristine terrain each shot so every
// projectile impacts. With the bug, the explosion count per call GROWS with SS
// history (re-explosion); with the fix it stays constant.
import { genTerrain, findSpawns, runAction, mulberry32 } from '../shared/sim.js';

const t = genTerrain(2400, 1000, 424242);
const spawns = findSpawns(t, 2, 777);
const ctx = {
  t, wind: 0, world: { gravity: 1, wind: 'none' },
  players: [], events: [], craterLog: [], objects: [], nextObjId: 1,
  rand: mulberry32(9),
};
function addPlayer(pid, char, team, sp, facing) {
  ctx.players.push({
    pid, char, team, x: sp.x, y: sp.y, vx: 0, vy: 0, facing,
    hp: 100, hpMax: 100, shield: 0, shieldMax: 0, alive: true, grounded: true, airborne: false,
    loadout: {}, ssReady: true, ownTurns: 0, due: 0, actedThisRound: false,
    turnDelay: 0, turnMoves: 0, frost: 0, burn: 0, poison: 0, lives: 0, respawnIn: -1,
  });
}
// colonel = hammerfall (3 projectiles). Target kept alive so the match can't end mid-test.
addPlayer('ss', 'colonel', 0, spawns[0], 1);
addPlayer('tgt', 'timber', 1, spawns[1], -1);

const origGrid = Uint8Array.from(t.grid);
const ss = ctx.players[0];
const N = 30;
const perCall = [];
for (let i = 0; i < N; i++) {
  t.grid.set(origGrid); // fresh terrain each shot so projectiles always impact
  ctx.events = [];
  ss.alive = true; ss.hp = 100; ss.x = spawns[0].x; ss.y = spawns[0].y; ss.vx = 0; ss.vy = 0;
  ctx.players[1].alive = true; ctx.players[1].hp = 100;
  runAction(ctx, ss, { kind: 'ss', angle: 0.8, power: 62 });
  perCall.push(ctx.events.filter(e => e.k === 'boom').length);
}
const total = perCall.reduce((a, b) => a + b, 0);
console.log('booms per SS call:', perCall.join(','));
console.log(`total=${total} max=${Math.max(...perCall)} craterLog=${ctx.craterLog.length}`);

if (total === 0) { console.log('❌ INCONCLUSIVE: no explosions fired (adjust aim)'); process.exit(1); }
// With the bug, call #k re-explodes every prior projectile, so the per-call count
// grows ~linearly with k (3,6,9,...). With the fix it stays flat (3,3,3,...).
if (perCall[N - 1] > perCall[0] * 2 + 2) {
  console.log('❌ FAIL: explosion count grows with SS history — re-explosion leak (runaway explode => server hang)');
  process.exit(1);
}
console.log('✅ PASS: each Super Shot explodes only its own projectiles (flat count)');
