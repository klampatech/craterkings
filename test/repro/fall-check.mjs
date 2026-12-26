// EVIDENCE for bead 00a (the gameplay flow).
//
// Kyle's case: "I destroyed the floor below an enemy, it fell, counted as a
// ring out". Measured on main:
//   carve the ground under a STANDING player -> surfaceY moves 528 -> 582,
//   solidAt(feet) goes false, and after an action the player is STILL
//   airborne:false, grounded:true, y:528 -- it floats over the hole.
//   integratePlayers() skips every player who is not already airborne, and
//   the only place a grounded player starts falling is the walk code
//   (shared/sim.js:542). So 'destroy the floor under an enemy' does not
//   drop them, and the ring-out Kyle saw only happened because they were
//   already airborne (knocked back).
//
// Usage: node test/repro/fall-check.mjs
import { genTerrain, findSpawns, mulberry32, runAction, carveCircle, surfaceY, solidAt } from '../../shared/sim.js';
import { CHARACTERS, WORLDS } from '../../shared/data.js';

const worldId = 'verdant';
const terrain = genTerrain(worldId, 7, 1);
const world = WORLDS[worldId];
const spawns = findSpawns(terrain, 2, 7);
const rnd = mulberry32(99);
const craterLog = [];
const objects = [];
let objId = 1;

const mk = (pid, char, team, x, y) => {
  const C = CHARACTERS[char];
  return {
    pid, name: pid, bot: false, char, team, hp: C.hp, hpMax: C.hp, shield: 0, shieldMax: 0,
    shieldRegen: false, frost: 0, burn: 0, poison: 0, x, y, vx: 0, vy: 0,
    grounded: true, airborne: false, facing: team === 'red' ? 1 : -1, aimDir: team === 'red' ? 1 : -1,
    alive: true, glide: false, boost: false, loadout: { siegeRocket: 9 }, ssUsedTurns: 0, ssReady: false,
    ownTurns: 0, actedThisRound: false, due: 0, lives: 0, respawnIn: 0, dealt: 0, kills: 0, ringouts: 0,
  };
};

const players = [mk('p0', 'colonel', 'red', spawns[0].x, spawns[0].y), mk('p1', 'colonel', 'blue', spawns[spawns.length - 1].x, spawns[spawns.length - 1].y)];
const ctx = { t: terrain, players, world, wind: { force: 0, angle: 0 }, rand: () => rnd(), events: [], craterLog, objects, nextObjId: () => objId++ };

const victim = players[1];
console.log('victim starts at', victim.x, victim.y, 'grounded', victim.grounded, 'airborne', victim.airborne);
console.log('surface under the victim before:', surfaceY(terrain, victim.x), '| solid below feet:', solidAt(terrain, victim.x, victim.y + 2));

// carve the ground out from under the victim (what a boom does)
const ops = carveCircle(terrain, victim.x, victim.y + 10, 40, { force: true });
craterLog.push(...ops);
console.log('carve ops:', ops.length);
console.log('surface under the victim AFTER :', surfaceY(terrain, victim.x), '| solid below feet:', solidAt(terrain, victim.x, victim.y + 2));

// now run a normal action (a shot) — the sim integrates free-flying players
const shooter = players[0];
runAction(ctx, shooter, { kind: 'shot', shot: 's1', angle: 0.5, power: 60 }, {});

console.log('\nafter an action:');
console.log('  victim alive      :', victim.alive);
console.log('  victim airborne   :', victim.airborne, '(true = it is falling)');
console.log('  victim grounded   :', victim.grounded);
console.log('  victim y          :', victim.y, '(unchanged = it is floating over the hole)');
console.log('  deathCause        :', victim.deathCause || '(none)');
console.log('  die events        :', ctx.events.filter(e => e.k === 'die').length);

// now the same, but the victim starts AIRBORNE (knocked back) over the hole
const v2 = players[1];
v2.alive = true; v2.airborne = true; v2.grounded = false; v2.y = v2.y - 5; v2.vy = 40;
ctx.events.length = 0;
runAction(ctx, shooter, { kind: 'shot', shot: 's1', angle: 0.5, power: 60 }, {});
console.log('\nif the victim was already airborne over the hole:');
console.log('  victim alive      :', v2.alive);
console.log('  victim y          :', v2.y);
console.log('  deathCause        :', v2.deathCause || '(none)');
console.log('  die events        :', JSON.stringify(ctx.events.filter(e => e.k === 'die')));
