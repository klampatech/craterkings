// Comprehensive interaction test: verifies damage calculations, passives, items,
// super shots, and all character/item mechanics against expected behavior.
import {
  genTerrain, findSpawns, mulberry32, runAction, roundTick, surfaceY,
  previewTrajectory, applyDamageChar, armorMult
} from '../shared/sim.js';
import { CHARACTERS, ITEMS, WORLDS, WORLD_IDS, WIND_PROFILES } from '../shared/data.js';

const issues = [];
let checks = 0;
function fail(where, msg) { issues.push(`[${where}] ${msg}`); }
function pass(where, msg) { checks++; }

function isNum(v) { return typeof v === 'number' && Number.isFinite(v); }

// Build a faithful match context
function makeMatch(charId, worldId, seed, wind, targetId = 'p1', targetChar = 'mirelle') {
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
    for (const id of C.pool) loadout[id] = 99;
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
    mkPlayer(targetId, targetChar, 'blue', spawns[spawns.length - 1].x, spawns[spawns.length - 1].y),
  ];
  
  const ctx = {
    t: terrain, players, world, wind, rand: () => rnd(), events: [],
    craterLog, objects, nextObjId: () => objId++,
  };
  return { ctx, players, terrain, world, spawns, rnd };
}

function resetPlayer(p, charId) {
  const C = CHARACTERS[charId];
  p.hp = C.hp;
  p.shield = C.shield || 0;
  p.shieldMax = C.shield || 0;
  p.frost = 0;
  p.burn = 0;
  p.poison = 0;
  p.alive = true;
  p.vx = 0; p.vy = 0;
  p.grounded = true; p.airborne = false;
  p.glide = false; p.boost = false;
}

console.log('=== Crater Kings Interaction Tests ===\n');
const t0 = Date.now();

// Test 1: Basic damage calculations
console.log('Testing damage calculations...');

// Test 1a: Shield class takes damage to shield first
{
  const { ctx, players } = makeMatch('colonel', 'verdant', 1234, 0);
  const target = players[1]; // Mirelle (Shield armor)
  
  resetPlayer(target, 'mirelle');
  
  // Mirelle has 220 shield, 760 HP
  const hpBefore = target.hp;
  const shieldBefore = target.shield;
  
  // Apply 100 explosive damage
  const result = applyDamageChar(target, 100, 'explosive', {});
  
  // Shield armor means damage goes to shield first
  if (target.shield !== shieldBefore - 100) {
    fail('shield-damage', `Expected shield to decrease by 100, got ${shieldBefore} -> ${target.shield}`);
  } else {
    pass('shield-damage', 'Shield absorbs 100 damage');
  }
  
  // HP should be unchanged if shield absorbed all damage
  if (target.hp !== hpBefore) {
    fail('shield-damage', `Expected HP unchanged, got ${hpBefore} -> ${target.hp}`);
  }
}

// Test 1b: Damage when shield is depleted
{
  const { ctx, players } = makeMatch('colonel', 'verdant', 1234, 0);
  const target = players[1]; // Mirelle
  
  target.shield = 50;
  target.hp = 760;
  
  // Apply 100 explosive damage - 50 hits shield, 50 hits HP
  applyDamageChar(target, 100, 'explosive', {});
  
  if (target.shield !== 0) {
    fail('shield-depletion', `Expected shield at 0, got ${target.shield}`);
  }
  if (target.hp !== 710) {
    fail('shield-depletion', `Expected HP 710 (760-50), got ${target.hp}`);
  }
  pass('shield-depletion', 'Shield depletes, damage overflows to HP');
}

// Test 2: Armor class multipliers
console.log('Testing armor class multipliers...');

{
  const mechElectric = armorMult('Mech', 'electric', {});
  if (mechElectric !== 1.25) fail('armor-mult', `Mech vs electric: expected 1.25, got ${mechElectric}`);
  else pass('armor-mult', 'Mech vs electric multiplier (1.25x)');
}

{
  const mechExplosive = armorMult('Mech', 'explosive', {});
  if (mechExplosive !== 0.9) fail('armor-mult', `Mech vs explosive: expected 0.9, got ${mechExplosive}`);
  else pass('armor-mult', 'Mech vs explosive multiplier (0.9x)');
}

{
  const bioExplosive = armorMult('Bio', 'explosive', {});
  if (bioExplosive !== 1.0) fail('armor-mult', `Bio vs explosive: expected 1.0, got ${bioExplosive}`);
  else pass('armor-mult', 'Bio has no weaknesses (1.0x)');
}

// Test 3: Frost stack damage multiplier
console.log('Testing frost stack mechanics...');

{
  const target = { char: 'mirelle', hp: 760, shield: 0, frost: 0 };
  
  // Test with 0 frost stacks
  const result0 = armorMult('Shield', 'frost', { frostStacks: 0 });
  if (result0 !== 1.0) fail('frost-mult', `Expected 1.0x with 0 stacks, got ${result0}`);
  
  // Test with 5 frost stacks
  target.frost = 5;
  const result5 = armorMult('Shield', 'frost', { frostStacks: target.frost });
  // 5 stacks = 5 * 5% = 25% increase = 1.25x
  if (result5 !== 1.25) fail('frost-mult', `Expected 1.25x with 5 stacks, got ${result5}`);
  
  pass('frost-mult', 'Frost stack multiplier calculation');
}

// Test 4: Arcane vs Shield class multipliers
console.log('Testing arcane vs shield multipliers...');

{
  const target = { char: 'mirelle', hp: 760, shield: 300, frost: 0 };
  
  // Normal arcane damage (x1.5 to shield)
  const result = applyDamageChar(target, 100, 'arcane', { isSS: false });
  
  // 100 * 1.5 = 150 damage to shield
  if (target.shield !== 150) {
    fail('arcane-shield', `Expected 150 shield remaining, got ${target.shield}`);
  }
  pass('arcane-shield', 'Arcane damage x1.5 vs Shield (normal)');
  
  // Reset and test SS
  target.shield = 300;
  target.hp = 760;
  applyDamageChar(target, 100, 'arcane', { isSS: true });
  
  // 100 * 2 = 200 damage to shield
  if (target.shield !== 100) {
    fail('arcane-shield', `Expected 100 shield remaining after SS, got ${target.shield}`);
  }
  pass('arcane-shield', 'Arcane SS damage x2 vs Shield');
}

// Test 5: Voltaire's Capacitor passive
console.log('Testing Voltaire capacitor passive...');

{
  const target = { char: 'voltaire', hp: 800, shield: 0, shieldMax: 300, frost: 0 };
  target.shieldRegen = false; // Voltaire has no regen
  
  // Apply 100 electric damage
  // Voltaire has Shield armor, so damage goes to shield first
  // But he starts with 0 shield, so all 100 goes to HP
  // Then capacitor restores shield from the damage dealt
  
  const result = applyDamageChar(target, 100, 'electric', {});
  
  // After applying 100 electric damage:
  // - Shield takes 0 (was 0), HP loses 100
  // - Capacitor: shield += (0 + 100 * 0.3) = 30
  if (target.shield !== 30) {
    fail('voltaire-capacitor', `Expected 30 shield from capacitor, got ${target.shield}`);
  }
  if (target.hp !== 700) {
    fail('voltaire-capacitor', `Expected 700 HP, got ${target.hp}`);
  }
  pass('voltaire-capacitor', 'Voltaire capacitor: electric restores 30% of damage as shield');
}

// Test 6: Knockback resistance (Trix)
console.log('Testing knockback resistance...');

{
  // Trix has knockbackResist: 50, meaning knockback below 50 is ignored
  const trix = CHARACTERS.trix;
  if (trix.knockbackResist !== 50) {
    fail('knockback-resist', `Trix should have knockbackResist 50, got ${trix.knockbackResist}`);
  }
  pass('knockback-resist', 'Trix has knockback resistance 50');
}

// Test 7: Item data consistency
console.log('Testing item data...');

const itemTests = [
  { id: 'siegeRocket', type: 'explosive', dmg: 140, ammo: 4 },
  { id: 'lobber', type: 'explosive', dmg: 130, ammo: 4 },
  { id: 'hailburst', type: 'explosive', dmg: 50, ammo: 3 },
  { id: 'peelOutBomb', type: 'explosive', dmg: 90, ammo: 2 },
  { id: 'blazeFlask', type: 'fire', dmg: 60, ammo: 3 },
  { id: 'seekerRocket', type: 'explosive', dmg: 120, ammo: 3 },
  { id: 'hallowedCharge', type: 'arcane', dmg: 260, ammo: 1 },
  { id: 'buckshot', type: 'impact', dmg: 60, ammo: 4 },
  { id: 'chillCloud', type: 'frost', dmg: 20, ammo: 2 },
  { id: 'fuseStick', type: 'explosive', dmg: 220, ammo: 2 },
  { id: 'proxMine', type: 'explosive', dmg: 150, ammo: 3 },
  { id: 'sentryTurret', type: 'electric', dmg: 30, ammo: 1 },
  { id: 'idolOfFavor', type: 'arcane', dmg: 0, ammo: 1 },
  { id: 'pulseMagnet', type: 'electric', dmg: 0, ammo: 2 },
];

for (const test of itemTests) {
  const item = ITEMS[test.id];
  if (!item) {
    fail('item-data', `Item ${test.id} not found`);
    continue;
  }
  if (item.type !== test.type) {
    fail('item-data', `Item ${test.id} has type ${item.type}, expected ${test.type}`);
  }
  if (item.dmg !== test.dmg) {
    fail('item-data', `Item ${test.id} has dmg ${item.dmg}, expected ${test.dmg}`);
  }
  if (item.ammo !== test.ammo) {
    fail('item-data', `Item ${test.id} has ammo ${item.ammo}, expected ${test.ammo}`);
  }
  pass('item-data', `Item ${test.id} data correct`);
}

// Test 8: Character pool validation
console.log('Testing character pools...');

for (const [charId, char] of Object.entries(CHARACTERS)) {
  if (!Array.isArray(char.pool) || char.pool.length !== 10) {
    fail('char-pool', `Character ${charId} pool should have 10 items, has ${char.pool?.length || 0}`);
    continue;
  }
  
  let valid = true;
  for (const itemId of char.pool) {
    if (!ITEMS[itemId]) {
      fail('char-pool', `Character ${charId} references unknown item ${itemId}`);
      valid = false;
    }
  }
  
  if (valid) pass('char-pool', `Character ${charId} has valid 10-item pool`);
}

// Test 9: Ultimate item flags
console.log('Testing ultimate item flags...');

const ultimateItems = [
  'hallowedCharge', 'sentryTurret', 'stampedeBeast',
  'barrageRun', 'emberRun', 'toxinRun', 'bunkerCracker',
  'monolithDrop', 'cataclysm'
];

for (const itemId of ultimateItems) {
  const item = ITEMS[itemId];
  if (!item) {
    fail('ultimate-flag', `Item ${itemId} not found`);
    continue;
  }
  if (!item.ultimate) {
    fail('ultimate-flag', `Item ${itemId} should have ultimate flag`);
  }
  pass('ultimate-flag', `Item ${itemId} has ultimate flag`);
}

// Test 10: Signature item flags
console.log('Testing signature item flags...');

const signatureItems = [
  'peelOutBomb', 'chillCloud', 'idolOfFavor', 'pulseMagnet',
  'swatBat', 'tunnelDrill', 'cataclysm', 'barrageRun'
];

for (const itemId of signatureItems) {
  const item = ITEMS[itemId];
  if (!item) {
    fail('signature-flag', `Item ${itemId} not found`);
    continue;
  }
  if (!item.signature) {
    fail('signature-flag', `Item ${itemId} should have signature flag`);
  }
  pass('signature-flag', `Item ${itemId} has signature flag`);
}

// Test 11: Character stats consistency
console.log('Testing character stats...');

const expectedStats = {
  colonel: { hp: 1150, shield: 0, armor: 'Mech', stamina: 4, aimDir: 1, baseDelay: 520 },
  mirelle: { hp: 760, shield: 220, armor: 'Shield', stamina: 5, aimDir: 1, baseDelay: 500, regenShield: 20 },
  skitter: { hp: 900, shield: 0, armor: 'Bio', stamina: 5, aimDir: -1, baseDelay: 520 },
  trix: { hp: 1300, shield: 0, armor: 'Bio', stamina: 3, aimDir: 1, baseDelay: 490, knockbackResist: 50 },
  timber: { hp: 1100, shield: 0, armor: 'Mech', stamina: 4, aimDir: 1, baseDelay: 520 },
  kestrel: { hp: 810, shield: 0, armor: 'Bio', stamina: 6, aimDir: 1, baseDelay: 480 },
  marlo: { hp: 1000, shield: 0, armor: 'Mech', stamina: 4, aimDir: 1, baseDelay: 500 },
  voltaire: { hp: 800, shield: 300, armor: 'Shield', stamina: 4, aimDir: 1, baseDelay: 500 },
  juno: { hp: 1000, shield: 0, armor: 'Mech', stamina: 5, aimDir: 1, baseDelay: 490 },
  ori: { hp: 900, shield: 0, armor: 'Mech', stamina: 5, aimDir: 1, baseDelay: 480 },
  mo: { hp: 1250, shield: 0, armor: 'Bio', stamina: 3, aimDir: 1, baseDelay: 490 },
  arachne: { hp: 950, shield: 0, armor: 'Mech', stamina: 5, aimDir: -1, baseDelay: 510 },
};

for (const [charId, expected] of Object.entries(expectedStats)) {
  const char = CHARACTERS[charId];
  if (!char) {
    fail('char-stats', `Character ${charId} not found`);
    continue;
  }
  
  let ok = true;
  for (const [key, val] of Object.entries(expected)) {
    if (char[key] !== val) {
      fail('char-stats', `Character ${charId}.${key} = ${char[key]}, expected ${val}`);
      ok = false;
    }
  }
  
  if (ok) pass('char-stats', `Character ${charId} stats correct`);
}

// Test 12: World properties
console.log('Testing world properties...');

for (const [worldId, world] of Object.entries(WORLDS)) {
  if (!world.gravity) {
    fail('world-props', `World ${worldId} missing gravity`);
  }
  if (!world.wind) {
    fail('world-props', `World ${worldId} missing wind`);
  }
  pass('world-props', `World ${worldId} has required properties`);
}

// Test 13: Wind profiles
console.log('Testing wind profiles...');

for (const [profileId, profile] of Object.entries(WIND_PROFILES)) {
  if (typeof profile.min !== 'number' || typeof profile.max !== 'number') {
    fail('wind-profiles', `Wind profile ${profileId} has invalid min/max`);
  }
  if (profile.min > profile.max) {
    fail('wind-profiles', `Wind profile ${profileId} has min > max`);
  }
  pass('wind-profiles', `Wind profile ${profileId} is valid`);
}

// Test 14: Super Shot properties
console.log('Testing super shot properties...');

for (const [charId, char] of Object.entries(CHARACTERS)) {
  if (!char.ss) {
    fail('super-shot', `Character ${charId} missing super shot`);
    continue;
  }
  if (!char.ss.id || !char.ss.name || !char.ss.desc) {
    fail('super-shot', `Character ${charId} super shot missing required fields`);
  }
  pass('super-shot', `Character ${charId} has valid super shot`);
}

// Test 15: Basic damage type consistency
console.log('Testing damage type consistency...');

const damageTypes = ['explosive', 'electric', 'arcane', 'impact', 'fire', 'poison', 'frost'];

for (const dmgType of damageTypes) {
  // Find at least one item with this damage type
  let found = false;
  for (const item of Object.values(ITEMS)) {
    if (item.type === dmgType) {
      found = true;
      break;
    }
  }
  if (!found) {
    fail('damage-types', `No items found with damage type '${dmgType}'`);
  } else {
    pass('damage-types', `Damage type '${dmgType}' is used by items`);
  }
}

// Test 16: Armor class coverage
console.log('Testing armor class coverage...');

const armorClasses = new Set();
for (const char of Object.values(CHARACTERS)) {
  if (!char.armor) {
    fail('armor-classes', `Character ${char.id} missing armor class`);
  }
  armorClasses.add(char.armor);
}

const expectedArmorClasses = ['Mech', 'Bio', 'Shield'];
for (const armorClass of expectedArmorClasses) {
  if (!armorClasses.has(armorClass)) {
    fail('armor-classes', `Armor class '${armorClass}' is not used by any character`);
  } else {
    pass('armor-classes', `Armor class '${armorClass}' is used`);
  }
}

// Test 17: Item kind coverage
console.log('Testing item kind coverage...');

const itemKinds = new Set();
for (const item of Object.values(ITEMS)) {
  itemKinds.add(item.kind);
}

const expectedKinds = ['projectile', 'placed', 'walker', 'strike', 'utility'];
for (const kind of expectedKinds) {
  if (!itemKinds.has(kind)) {
    fail('item-kinds', `Item kind '${kind}' is not used by any item`);
  } else {
    pass('item-kinds', `Item kind '${kind}' is used`);
  }
}

console.log(`\nRan ${checks} interaction checks`);

if (issues.length === 0) {
  console.log(`\n✅ ALL INTERACTION TESTS PASSED — ${checks} checks in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  process.exit(0);
} else {
  console.log(`\n❌ FOUND ${issues.length} ISSUE(S):`);
  const seen = new Set();
  let shown = 0;
  for (const i of issues) {
    const key = i.replace(/\[.*?\]/, '').slice(0, 80);
    if (seen.has(key)) continue;
    seen.add(key);
    console.log('  • ' + i);
    if (++shown >= 50) { console.log(`  ... and ${issues.length - shown} more`); break; }
  }
  process.exit(1);
}
