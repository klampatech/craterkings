// Child process: fly kestrel's Razor Return super shot straight up at max
// power and report the blast radius it ends up with.
//
// On the unpatched sim this NEVER RETURNS — `p.boomR` doubles every simulation
// step after age > 4, so by the time the boomerang comes back down the radius
// is ~1e38, and carveCircle()'s nested cell loop over that radius pins the
// process at 100% CPU forever. The parent (test/razor-blast.mjs) runs this
// with a timeout, so the hang shows up as a failed test rather than a stuck
// test run.
import {
  genTerrain, findSpawns, mulberry32, runAction, surfaceY, carveCircle,
} from '../../shared/sim.js';
import * as sim from '../../shared/sim.js';
import { CHARACTERS, WORLDS, CELL } from '../../shared/data.js';

// The caps only exist on the patched sim; fall back so this child also runs
// against the unpatched code (where the point is that it never returns).
const RAZOR_MAX_RADIUS = sim.RAZOR_MAX_RADIUS ?? 480;
const MAX_CARVE_CELLS = sim.MAX_CARVE_CELLS ?? 80;

const worldId = 'cinder';
const seed = 4242;
const terrain = genTerrain(worldId, seed, 1);
const world = WORLDS[worldId];
const spawns = findSpawns(terrain, 1, seed);
const rnd = mulberry32(seed ^ 0xBEEF);
const craterLog = [];
const objects = [];
let objId = 1;

const ch = CHARACTERS.kestrel;
const player = {
  pid: 'p0', name: 'p0', bot: false, char: 'kestrel', team: 'red',
  hp: ch.hp, hpMax: ch.hp, shield: 0, shieldMax: 0,
  frost: 0, burn: 0, poison: 0,
  x: spawns[0].x, y: spawns[0].y, vx: 0, vy: 0, grounded: true, airborne: false,
  facing: 1, aimDir: 1, alive: true,
  loadout: {}, ssUsedTurns: 0, ssReady: true, ownTurns: 0, actedThisRound: false,
  due: 0, lives: 0, respawnIn: 0, dealt: 0, kills: 0, ringouts: 0,
};

const ctx = {
  t: terrain, players: [player], world, wind: 0, rand: () => rnd(), events: [],
  craterLog, objects, nextObjId: () => objId++,
};

const t0 = Date.now();
// straight up, maximum power — the longest flight the razor's growth can ride out
runAction(ctx, player, { kind: 'ss', angle: 1.5, power: 100 });
const elapsed = Date.now() - t0;

// the largest blast radius any event claimed
let maxR = 0;
for (const ev of ctx.events) {
  if (typeof ev.r === 'number' && ev.r > maxR) maxR = ev.r;
  if (typeof ev.radius === 'number' && ev.radius > maxR) maxR = ev.radius;
}

// a carve with an absurd radius must return promptly, not spin
const t1 = Date.now();
carveCircle(terrain, 200, 200, 1e38);
carveCircle(terrain, 200, 200, Infinity);
carveCircle(terrain, 200, 200, NaN);
const carveElapsed = Date.now() - t1;

console.log(JSON.stringify({
  elapsedMs: elapsed,
  carveElapsedMs: carveElapsed,
  maxR,
  craterCells: craterLog.length,
  RAZOR_MAX_RADIUS,
  MAX_CARVE_CELLS,
}));
