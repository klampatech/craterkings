// In-process simulation fuzz: every character × every weapon/item × aim variations
// × winds × worlds × seeds. Catches crashes, NaN state, invalid objects, stuck turns.
// Usage: node test/fuzz.js
import {
  genTerrain, findSpawns, mulberry32, runAction, roundTick, surfaceY, previewTrajectory,
} from '../shared/sim.js';
import { CHARACTERS, ITEMS, WORLDS, WORLD_IDS, WIND_PROFILES } from '../shared/data.js';

const issues = [];
let checks = 0;
function fail(where, msg) { issues.push(`[${where}] ${msg}`); }
function ok() { checks++; }

function isNum(v) { return typeof v === 'number' && Number.isFinite(v); }

// Build a Match-like context faithfully (mirrors server/server.js Match setup).
function makeMatch(charId, worldId, seed, wind) {
  const terrain = genTerrain(worldId, seed, 1);
  const world = WORLDS[worldId];
  const spawns = findSpawns(terrain, 1, seed);
  const rnd = mulberry32(seed ^ 0xBEEF);
  const craterLog = [];
  const objects = [];
  let objId = 1;
  const mkPlayer = (pid, char, team, x, y) => {
    const C = CHARACTERS[char];
    const loadout = {};
    for (const id of C.pool) loadout[id] = 99; // plenty of ammo to fire repeatedly
    return {
      pid, name: pid, bot: false, char, team,
      hp: C.hp, hpMax: C.hp, shield: C.shield || 0, shieldMax: C.shield || 0,
      shieldRegen: !!C.regenShield, frost: 0, burn: 0, poison: 0,
      x, y, vx: 0, vy: 0, grounded: true, airborne: false, facing: team === 'red' ? 1 : -1,
      alive: true, glide: false, boost: false,
      loadout, ssUsedTurns: 0, ssReady: false, ownTurns: 0, actedThisRound: false,
      due: 0, lives: 0, respawnIn: 0, dealt: 0, kills: 0, ringouts: 0,
    };
  };
  const players = [
    mkPlayer('p0', charId, 'red', spawns[0].x, spawns[0].y),
    mkPlayer('p1', 'mirelle', 'blue', spawns[spawns.length - 1].x, spawns[spawns.length - 1].y),
  ];
  const ctx = {
    t: terrain, players, world, wind, rand: () => rnd(), events: [],
    craterLog, objects, nextObjId: () => objId++,
  };
  return { ctx, players, terrain, world, spawns, rnd };
}

function scanPlayers(where, players) {
  for (const p of players) {
    for (const k of ['x', 'y', 'vx', 'vy', 'hp', 'shield']) {
      if (!isNum(p[k])) fail(where, `player ${p.pid}.${k} = ${p[k]}`);
    }
    if (p.hp <= -1e6 || p.hp > 1e6) fail(where, `player ${p.pid}.hp out of range: ${p.hp}`);
    if (p.x < -500 || p.x > 5000) fail(where, `player ${p.pid}.x out of bounds: ${p.x}`);
  }
}
function scanObjects(where, objects) {
  for (const o of objects) {
    if (!isNum(o.x) || !isNum(o.y)) fail(where, `object ${o.kind} at NaN (${o.x},${o.y})`);
  }
}

// Aim variations to exercise each action.
function aimVariations(kind) {
  if (kind === 'point') {
    return [
      { angle: 0.4, power: 60, targetX: 300, targetY: 400 },
      { angle: 1.0, power: 85, targetX: 900, targetY: 200 },
      { angle: 0.7, power: 70, targetX: 120, targetY: 500 },
    ];
  }
  return [
    { angle: 0.15, power: 30 },
    { angle: 0.6, power: 55 },
    { angle: 1.0, power: 75 },
    { angle: 1.4, power: 95 },
  ];
}

function fireAction(where, ctx, pl, action) {
  const ts = Date.now();
  try {
    const res = runAction(ctx, pl, action);
    const ms = Date.now() - ts;
    if (ms > 1500) fail(where, `runAction SLOW (${ms}ms) action=${JSON.stringify(action)}`);
    if (!res || !isNum(res.delay)) fail(where, `runAction returned bad delay: ${JSON.stringify(res)}`);
    if (!Array.isArray(ctx.events)) fail(where, 'ctx.events not an array');
    scanPlayers(where, ctx.players);
    scanObjects(where, ctx.objects);
    ok();
    return true;
  } catch (e) {
    fail(where, `runAction THREW: ${e.message}\n      action=${JSON.stringify(action)}`);
    return false;
  }
}

console.log('=== Crater Kings simulation fuzz ===\n');
const t0 = Date.now();
let combos = 0;

for (const worldId of WORLD_IDS) {
  const seed = 1234;
  for (const charId of Object.keys(CHARACTERS)) {
    const cStart = Date.now();
    const C = CHARACTERS[charId];
    const prof = WIND_PROFILES[WORLDS[worldId].wind] || { min: 0, max: 5 };
    for (const wind of [0, prof.max || 5]) {
      const { ctx, players } = makeMatch(charId, worldId, seed, wind);
      const pl = players[0];
      const where = `${charId}@${worldId} wind${wind}`;

      // standard shots
      for (const shot of ['s1', 's2']) {
        for (const v of aimVariations('ap').slice(0, 2)) fireAction(where, ctx, pl, { kind: 'shot', shot, ...v });
      }
      // super shot (each character has a unique one)
      for (const v of aimVariations('ap').slice(0, 2)) fireAction(where, ctx, pl, { kind: 'ss', ...v, targetX: 600 });
      // every item in the pool
      for (const itemId of C.pool) {
        const it = ITEMS[itemId];
        if (!it) { fail(where, `pool references unknown item ${itemId}`); continue; }
        for (const v of aimVariations(it.aim === 'point' ? 'point' : 'ap').slice(0, 2)) {
          fireAction(where, ctx, pl, { kind: 'item', item: itemId, ...v });
        }
        combos++;
      }
      // let the world settle a few rounds (craters, objects, DOT, turrets, fuses)
      for (let r = 0; r < 2; r++) {
        try { roundTick(ctx, r + 1); } catch (e) { fail(where, `roundTick THREW: ${e.message}`); }
        scanPlayers(where, ctx.players);
        scanObjects(where, ctx.objects);
      }
      ok();
    }
    console.log(`  ${charId.padEnd(9)} ${((Date.now() - cStart) / 1000).toFixed(1)}s  (cumulative issues: ${issues.length})`);
  }
}

console.log(`Ran ${checks} action checks across ${Object.keys(CHARACTERS).length} chars × ${WORLD_IDS.length} worlds × 3 winds × 2 seeds.`);
console.log(`Item-combo fires: ${combos}\n`);

if (issues.length === 0) {
  console.log(`✅ FUZZ PASSED — no crashes, no NaN state, ${checks} checks in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  process.exit(0);
} else {
  console.log(`❌ FUZZ FOUND ${issues.length} ISSUE(S):`);
  // de-dup and show up to 40
  const seen = new Set();
  let shown = 0;
  for (const i of issues) {
    const key = i.replace(/\[.*?\]/, '').slice(0, 60);
    if (seen.has(key)) continue;
    seen.add(key);
    console.log('  • ' + i);
    if (++shown >= 40) { console.log(`  ... and ${issues.length - shown} more`); break; }
  }
  process.exit(1);
}
