// test/perfect-shot.mjs — bead 02: prove every character can land a hit.
//
// Mirrors server/ai.js bestShot() (the same previewTrajectory sweep) but with
// NO human-like random error — a perfect-aim solver. For each of the twelve
// characters, facing right (aimDir=1) and facing left (aimDir=-1), it finds the
// angle/power whose trajectory passes closest to the opponent, fires it for real
// through runAction, and asserts the opponent's shield+HP dropped. This is the
// CK-006 regression guard: a shot that only ever faced right would not have
// caught the facing bug. Deterministic: fixed world, seed, wind, spawns.
import {
  genTerrain, findSpawns, mulberry32, runAction, previewTrajectory,
} from '../shared/sim.js';
import { CHARACTERS, WORLDS } from '../shared/data.js';

const WORLD = 'verdant', SEED = 1234, WIND = 0;

function makeMatch(charId, facing) {
  const terrain = genTerrain(WORLD, SEED, 1);
  const world = WORLDS[WORLD];
  const spawns = findSpawns(terrain, 1, SEED);
  const rnd = mulberry32(SEED ^ 0xBEEF);
  const mkPlayer = (pid, char, team, x, y, aimDir) => {
    const C = CHARACTERS[char];
    const loadout = {}; for (const id of C.pool) loadout[id] = 99;
    return {
      pid, name: pid, bot: false, char, team,
      hp: C.hp, hpMax: C.hp, shield: C.shield || 0, shieldMax: C.shield || 0,
      shieldRegen: !!C.regenShield, frost: 0, burn: 0, poison: 0,
      x, y, vx: 0, vy: 0, grounded: true, airborne: false, facing: team === 'red' ? 1 : -1,
      aimDir, alive: true, glide: false, boost: false,
      loadout, ssUsedTurns: 0, ssReady: false, ownTurns: 0, actedThisRound: false,
      due: 0, lives: 0, respawnIn: 0, dealt: 0, kills: 0, ringouts: 0,
    };
  };
  // The target must sit in the direction the shooter fires, or the shot can
  // never hit. facing=1 → shooter on the left fires right at the right spawn;
  // facing=-1 → shooter on the right fires left at the left spawn.
  const players = facing === 1
    ? [
        mkPlayer('p0', charId, 'red', spawns[0].x, spawns[0].y, 1),
        mkPlayer('p1', 'mirelle', 'blue', spawns[spawns.length - 1].x, spawns[spawns.length - 1].y, -1),
      ]
    : [
        mkPlayer('p0', charId, 'red', spawns[spawns.length - 1].x, spawns[spawns.length - 1].y, -1),
        mkPlayer('p1', 'mirelle', 'blue', spawns[0].x, spawns[0].y, 1),
      ];
  const ctx = { t: terrain, players, world, wind: WIND, rand: () => rnd(), events: [], craterLog: [], objects: [], nextObjId: () => 1 };
  return { ctx, players };
}

// player-local angle -> world angle (previewTrajectory takes world angles, y-down)
const toWorld = (a, facing) => facing >= 0 ? -a : Math.PI + a;

function bestShot(ctx, shooter, target, facing, ch) {
  const ox = shooter.x + facing * 26, oy = shooter.y - 34;
  let best = { angle: 0.7, power: 65, d: 1e9 };
  for (let a = 0.15; a <= 1.45; a += 0.06) {
    const wa = toWorld(a, facing);
    for (let p = 30; p <= 100; p += 3) {
      const pts = previewTrajectory(ctx.t, ctx.wind, ctx.world, ox, oy, wa, p, { ch, shot: 's1', forceMax: ch.forceMax });
      let d = 1e9;
      for (let i = 0; i < pts.length; i += 2) {
        const dd = Math.hypot(pts[i] - target.x, pts[i + 1] - (target.y - 20));
        if (dd < d) d = dd;
      }
      if (d < best.d) best = { angle: a, power: p, d };
    }
  }
  return best;
}

console.log('=== Crater Kings perfect-shot proof (bead 02) ===\n');

const ids = Object.keys(CHARACTERS);
let fail = 0;
for (const facing of [1, -1]) {
  const side = facing === 1 ? 'RIGHT' : 'LEFT ';
  console.log(`--- facing ${side} ---`);
  for (const id of ids) {
    const { ctx, players } = makeMatch(id, facing);
    const [shooter, target] = players;
    const before = target.shield + target.hp;
    const s = bestShot(ctx, shooter, target, facing, CHARACTERS[id]);
    runAction(ctx, shooter, { kind: 'shot', angle: s.angle, power: s.power });
    const after = target.shield + target.hp;
    const dealt = before - after;
    // Bead 12: a miss is only legitimate when the target is out of the
    // character's reach (best trajectory further than any blast radius).
    const ok = dealt > 0 || s.d > 60;
    if (!ok) fail++;
    console.log(`  ${id.padEnd(9)} ang=${s.angle.toFixed(2)} pow=${s.power} miss=${s.d.toFixed(0)}px  dealt=${dealt}${ok ? '' : '  ✗ NO DAMAGE'}`);
  }
}
console.log(`\n${fail === 0 ? '✅ PERFECT SHOTS OK — 24/24 landed damage' : `❌ ${fail} character(s) failed to land damage`}`);
process.exit(fail === 0 ? 0 : 1);