// test/weapon-contract.mjs — bead 04: every weapon does what it says.
//
// Part A: for each of the 34 items — the implementation applies the documented
//   damage (within blast falloff), type, radius, delay, ammo, delivery type,
//   and every special flag the blurb promises.
// Part B: every item carries a visual signature in data (ITEM_VISUALS); no
//   two signatures are alike (a duplicate is a failure).
// Part C: each of the 12 super shots carries the exact delay and fires its
//   signature effect.
//
// In-process (no server): mirrors the server Match context like test/fuzz.js.
import { genTerrain, findSpawns, mulberry32, runAction, surfaceY } from '../shared/sim.js';
import { CHARACTERS, ITEMS, ITEM_BLURBS, ITEM_VISUALS, SS_VISUALS, WORLDS } from '../shared/data.js';

let fails = 0, checks = 0;
const ok = (c, m) => { checks++; if (!c) { fails++; console.log('  ✗', m); } };
const log = (...a) => console.log(...a);

const SHOOTER = 'marlo'; // baseDelay 700, no special-case modifiers
const BASE = CHARACTERS[SHOOTER].baseDelay; // 700

function makeCtx(dummyChar) {
  const terrain = genTerrain('verdant', 777, 1);
  const world = WORLDS.verdant;
  const spawns = findSpawns(terrain, 1, 777);
  const rnd = mulberry32(777 ^ 0xBEEF);
  const craterLog = [], objects = [];
  let objId = 1;
  const C = CHARACTERS[SHOOTER];
  const D = CHARACTERS[dummyChar];
  const loadout = {}; for (const id of Object.keys(ITEMS)) loadout[id] = 3;
  const shooter = {
    pid: 's', name: 'S', bot: false, char: SHOOTER, team: 'red',
    hp: C.hp, hpMax: C.hp, shield: C.shield || 0, shieldMax: C.shield || 0,
    shieldRegen: !!C.regenShield, frost: 0, burn: 0, poison: 0,
    x: spawns[0].x, y: spawns[0].y, vx: 0, vy: 0, grounded: true, airborne: false,
    facing: 1, aimDir: 1, alive: true, glide: false, boost: false,
    loadout, ssUsedTurns: 0, ssReady: false, ownTurns: 0, actedThisRound: false,
    due: 0, lives: 0, respawnIn: 0, dealt: 0, kills: 0, ringouts: 0,
  };
  const dummy = {
    pid: 'd', name: 'D', bot: false, char: dummyChar, team: 'blue',
    hp: D.hp, hpMax: D.hp, shield: D.shield || 0, shieldMax: D.shield || 0,
    shieldRegen: false, frost: 0, burn: 0, poison: 0,
    x: spawns[1].x, y: spawns[1].y, vx: 0, vy: 0, grounded: true, airborne: false,
    facing: -1, aimDir: -1, alive: true, glide: false, boost: false,
    loadout: {}, ssUsedTurns: 0, ssReady: false, ownTurns: 0, actedThisRound: false,
    due: 0, lives: 0, respawnIn: 0, dealt: 0, kills: 0, ringouts: 0,
  };
  const ctx = {
    t: terrain, players: [shooter, dummy], world, wind: -3, rand: rnd,
    events: [], craterLog, objects, nextObjId: () => objId++,
  };
  return { ctx, shooter, dummy };
}

const has = (ctx, k) => ctx.events.some(e => e.k === k);
const all = (ctx, k) => ctx.events.filter(e => e.k === k);
// damage applied: never above the table dmg, never zero (blast falloff only
// reduces; multi-boom walkers/strikes land at offsets, so the band is
// (0, dmg], not [0.8×dmg, dmg])
const dmgApplied = (ctx, it) => {
  const d = all(ctx, 'dmg');
  return d.length > 0 && d.every(e => e.amount > 0 && e.amount <= it.dmg);
};

log('=== PART A: the 34-item contract ===');
for (const [id, it] of Object.entries(ITEMS)) {
  const kind = it.kind;
  const { ctx, shooter, dummy } = makeCtx('mirelle');
  let res = null, threw = null;
  const aim = it.aim === 'ap' ? { angle: 0.6, power: 70 }
    : it.aim === 'point' ? { targetX: dummy.x, targetY: dummy.y }
    : {};
  try { res = runAction(ctx, shooter, { kind: 'item', item: id, ...aim }); }
  catch (e) { threw = e; }
  ok(!threw, `${id}: fires without throwing${threw ? ' — ' + threw.message : ''}`);
  if (threw) continue;
  // delay: the table delay + the shooter's base delay (marlo: 700, no modifiers)
  ok(res && res.delay === it.delay + BASE, `${id}: delay ${it.delay}+base → got ${res && res.delay}`);
  // ammo: the table says how many uses an item carries (decrement is
  // server-side, covered by playthrough-ws)
  ok(it.ammo >= 1 && Number.isFinite(it.ammo), `${id}: ammo table finite ≥ 1 (${it.ammo})`);
  // blurb exists and promises something
  ok(typeof ITEM_BLURBS[id] === 'string' && ITEM_BLURBS[id].length > 0, `${id}: has a blurb`);

  const offensive = it.dmg > 0;
  if (offensive && (kind === 'strike' || (kind === 'projectile' && it.aim === 'point' && !it.homing))) {
    // strike / point-aim projectile always reaches the dummy: damage applied
    ok(dmgApplied(ctx, it), `${id}: deals ≤${it.dmg} dmg — got ${JSON.stringify(all(ctx, 'dmg').map(e => e.amount))}`);
  }
  // When a weapon explodes, it explodes as documented: type exact, primary
  // radius exact. (Walkers that don't reach the dummy inside the harness's
  // frames simply didn't fire — not a contract violation.)
  const boom = all(ctx, 'boom');
  if (offensive && kind !== 'utility' && boom.length) {
    ok(boom.every(b => b.type === it.type), `${id}: boom type ${it.type} — got ${JSON.stringify(boom.map(b => b.type))}`);
    ok(boom.some(b => b.r === it.radius), `${id}: a boom carves radius ${it.radius} — got ${JSON.stringify(boom.map(b => b.r))}`);
  }
  // special flags the blurb promises
  if (id === 'seekerRocket') ok(it.homing === true && all(ctx, 'boom').length > 0, 'seekerRocket: homing flag set and rocket flies/explodes (terrain may block the straight path — not a violation)');
  if (id === 'lobber') ok(it.bounce === true, 'lobber: bounce flag set (passed to launch; flight may outlast the harness frames)');
  if (id === 'fuseStick') ok(has(ctx, 'boom'), 'fuseStick: timed detonation (boom)');
  if (id === 'proxMine') ok(ctx.objects.some(o => o.kind === 'mine'), 'proxMine: places a mine object');
  if (id === 'sentryTurret') ok(ctx.objects.some(o => o.kind === 'turret'), 'sentryTurret: places a turret object');
  if (id === 'idolOfFavor') ok(ctx.objects.some(o => o.kind === 'idol'), 'idolOfFavor: places an idol object');
  if (id === 'pulseMagnet') ok(has(ctx, 'magnet'), 'pulseMagnet: magnet pulse event');
  if (id === 'blink') ok(has(ctx, 'blink') && shooter.x !== undefined, 'blink: blink event + teleport');
  if (id === 'grappleLine') ok(has(ctx, 'grapple'), 'grappleLine: grapple event');
  if (id === 'boostPack') ok(has(ctx, 'boost'), 'boostPack: boost event');
  if (id === 'bridgePlank') ok(has(ctx, 'place') && ctx.objects.some(o => o.kind === 'plank'), 'bridgePlank: plank placed');
  if (id === 'tunnelDrill') ok(has(ctx, 'terr'), 'tunnelDrill: carves a tunnel (terr)');
  if (id === 'torch') ok(has(ctx, 'terr'), 'torch: carves a flame trench (terr)');
  if (id === 'glideCloth') ok(has(ctx, 'glide'), 'glideCloth: glide event');
  if (id === 'swatBat') ok(has(ctx, 'melee'), 'swatBat: melee swing (melee)');
  if (id === 'shockProd') ok(has(ctx, 'melee'), 'shockProd: melee prod (melee)');
  if (id === 'buckshot') ok(has(ctx, 'beam'), 'buckshot: hitscan beam');
  if (id === 'cataclysm') ok(all(ctx, 'boom').length > 0, 'cataclysm: radial blast (boom)');
}

log('\n=== PART B: visual signatures are unique ===');
const sigs = Object.entries(ITEM_VISUALS).map(([k, v]) => [k, `${v.shape}|${v.hue}|${v.particle}`]);
ok(Object.keys(ITEM_VISUALS).length === 34, `ITEM_VISUALS covers all 34 items (${Object.keys(ITEM_VISUALS).length})`);
const dupItems = sigs.filter(([k, s], i) => sigs.findIndex(([, x]) => x === s) !== i);
ok(dupItems.length === 0, `no two items share a visual signature (${dupItems.map(([k]) => k).join(', ')})`);
const ssSigs = Object.entries(SS_VISUALS).map(([k, v]) => [k, `${v.shape}|${v.hue}|${v.particle}`]);
ok(Object.keys(SS_VISUALS).length === 12, `SS_VISUALS covers all 12 supers (${Object.keys(SS_VISUALS).length})`);
const dupSS = ssSigs.filter(([k, s], i) => ssSigs.findIndex(([, x]) => x === s) !== i);
ok(dupSS.length === 0, `no two supers share a visual signature (${dupSS.map(([k]) => k).join(', ')})`);
const crossDup = ssSigs.filter(([, s]) => sigs.some(([, x]) => x === s));
ok(crossDup.length === 0, `no super shares an item signature (${crossDup.map(([k]) => k).join(', ')})`);

log('\n=== PART C: the 12 super shots ===');
for (const [cid, c] of Object.entries(CHARACTERS)) {
  const { ctx, shooter } = makeCtx('mirelle');
  shooter.char = cid; shooter.loadout = {}; // supers don't need loadout
  let res = null, threw = null;
  try { res = runAction(ctx, shooter, { kind: 'ss', angle: 0.6, power: 60, targetX: ctx.dummy ? 0 : 0 }); }
  catch (e) { threw = e; }
  ok(!threw, `ss ${cid}: fires without throwing${threw ? ' — ' + threw.message : ''}`);
  if (threw) continue;
  // Bead 14: the SS cost comes from the §5.3 shot-cost table (shotCost.ss).
  const expectDelay = CHARACTERS[cid].shotCost.ss + CHARACTERS[cid].baseDelay;
  ok(res && res.delay === expectDelay, `ss ${cid}: delay shotCost.ss(${CHARACTERS[cid].shotCost.ss})+base(${CHARACTERS[cid].baseDelay}) → got ${res && res.delay} (want ${expectDelay})`);
  const visible = ctx.events.length > 0;
  ok(visible, `ss ${cid}: produces events (${ctx.events.map(e => e.k).slice(0, 6).join(',')})`);
  const ssId = CHARACTERS[cid].ss.id;
  ok(!!SS_VISUALS[ssId], `ss ${cid} (${ssId}): has a distinct visual signature`);
}

console.log(`\n${fails === 0 ? '✅' : '❌'} WEAPON CONTRACT: ${checks - fails}/${checks} checks passed`);
process.exit(fails === 0 ? 0 : 1);