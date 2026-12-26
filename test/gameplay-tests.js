// Comprehensive gameplay test: simulates real matches and verifies
// damage calculations, item behaviors, and character mechanics.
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

console.log('=== Crater Kings Gameplay Tests ===\n');
const t0 = Date.now();

// Test 1: Verify the shield damage bug
console.log('Testing shield damage calculation...');

{
  // Create a Mirelle with 50 shield
  const target = { char: 'mirelle', hp: 760, shield: 50, shieldMax: 220, frost: 0, burn: 0, poison: 0 };
  
  console.log('  Before: shield=' + target.shield + ' hp=' + target.hp);
  
  const result = applyDamageChar(target, 100, 'explosive', {});
  
  console.log('  After: shield=' + target.shield + ' hp=' + target.hp);
  console.log('  Result:', result);
  
  // BUG: The function returns total=50 (only shield damage), but 100 damage was applied
  // Expected: 50 shield lost, 50 HP lost (total damage = 100)
  // Actual: 50 shield lost, 0 HP lost (total damage = 50, but 100 was applied!)
  
  if (result.total !== 100) {
    fail('shield-bug', `Damage calculation bug: applied 100 damage but only ${result.total} was accounted for`);
  }
  if (target.shield !== 0) {
    fail('shield-bug', `Expected shield at 0, got ${target.shield}`);
  }
  if (target.hp !== 710) {
    fail('shield-bug', `Expected HP 710 (760-50 overflow), got ${target.hp}`);
  }
}

// Test 2: Verify Voltaire's capacitor doesn't work correctly
console.log('Testing Voltaire capacitor...');

{
  const target = { char: 'voltaire', hp: 800, shield: 0, shieldMax: 300, frost: 0 };
  
  console.log('  Before: shield=' + target.shield + ' hp=' + target.hp);
  
  const result = applyDamageChar(target, 100, 'electric', {});
  
  console.log('  After: shield=' + target.shield + ' hp=' + target.hp);
  console.log('  Result:', result);
  
  // Voltaire has Shield armor, starts with 0 shield
  // 100 electric damage -> shield takes 0 (was 0), HP loses 100
  // But then capacitor tries to restore: shield += (0 + 100 * 0.3) = 30
  // However, the code checks `amt > 0` where amt is the damage AFTER shield absorption
  // Since shield absorbed 0, amt = 100, so capacitor should work
  
  if (target.shield !== 30) {
    fail('voltaire-bug', `Expected 30 shield from capacitor, got ${target.shield}`);
  }
  if (target.hp !== 700) {
    fail('voltaire-bug', `Expected 700 HP, got ${target.hp}`);
  }
}

// Test 3: Verify arcane vs shield multipliers
console.log('Testing arcane vs shield...');

{
  const target = { char: 'mirelle', hp: 760, shield: 300, frost: 0 };
  
  // Normal arcane damage (x1.5 to shield)
  const result = applyDamageChar(target, 100, 'arcane', { isSS: false });
  
  // 100 * 1.5 = 150 damage to shield (but capped at 300 shield available)
  if (target.shield !== 150) {
    fail('arcane-shield', `Expected 150 shield remaining, got ${target.shield}`);
  }
  if (result.total !== 150) {
    fail('arcane-shield', `Expected 150 total damage, got ${result.total}`);
  }
  pass('arcane-shield', 'Arcane damage x1.5 vs Shield (normal)');
}

{
  const target = { char: 'mirelle', hp: 760, shield: 300, frost: 0 };
  
  // SS arcane damage (x2 to shield)
  applyDamageChar(target, 100, 'arcane', { isSS: true });
  
  // 100 * 2 = 200 damage to shield
  if (target.shield !== 100) {
    fail('arcane-shield', `Expected 100 shield remaining after SS, got ${target.shield}`);
  }
  pass('arcane-shield', 'Arcane SS damage x2 vs Shield');
}

// Test 4: Verify frost stack multiplier
console.log('Testing frost stack multiplier...');

{
  const target = { char: 'mirelle', hp: 760, shield: 0, frost: 0 };
  
  // 0 frost stacks = 1.0x multiplier
  let result = applyDamageChar(target, 100, 'frost', {});
  if (target.hp !== 660) {
    fail('frost-mult', `Expected 660 HP with 0 stacks, got ${target.hp}`);
  }
  pass('frost-mult', 'Frost damage with 0 stacks (1.0x)');
}

{
  const target = { char: 'mirelle', hp: 760, shield: 0, frost: 5 };
  
  // 5 frost stacks = 1.25x multiplier
  target.hp = 760; // reset
  const result = applyDamageChar(target, 100, 'frost', {});
  
  // 100 * 1.25 = 125 damage
  if (target.hp !== 635) {
    fail('frost-mult', `Expected 635 HP with 5 stacks (125 damage), got ${target.hp}`);
  }
  pass('frost-mult', 'Frost damage with 5 stacks (1.25x)');
}

// Test 5: Verify armor class multipliers
console.log('Testing armor class multipliers...');

{
  // Mech vs electric: x1.25
  const mult = armorMult('Mech', 'electric', {});
  if (mult !== 1.25) {
    fail('armor-mult', `Mech vs electric: expected 1.25, got ${mult}`);
  }
  pass('armor-mult', 'Mech vs electric multiplier (1.25x)');
}

{
  // Mech vs explosive: x0.9
  const mult = armorMult('Mech', 'explosive', {});
  if (mult !== 0.9) {
    fail('armor-mult', `Mech vs explosive: expected 0.9, got ${mult}`);
  }
  pass('armor-mult', 'Mech vs explosive multiplier (0.9x)');
}

{
  // Bio has no weaknesses
  const mult = armorMult('Bio', 'explosive', {});
  if (mult !== 1.0) {
    fail('armor-mult', `Bio vs explosive: expected 1.0, got ${mult}`);
  }
  pass('armor-mult', 'Bio has no weaknesses (1.0x)');
}

// Test 6: Verify no items use electric damage type
console.log('Testing damage type coverage...');

{
  const electricItems = Object.entries(ITEMS).filter(([id, item]) => item.type === 'electric');
  
  if (electricItems.length === 0) {
    fail('damage-type-coverage', 'No items use electric damage type');
  } else {
    pass('damage-type-coverage', `Found ${electricItems.length} items with electric damage type`);
  }
}

{
  const poisonItems = Object.entries(ITEMS).filter(([id, item]) => item.type === 'poison');
  
  if (poisonItems.length < 2) {
    fail('damage-type-coverage', `Only ${poisonItems.length} items use poison damage type (expected at least 2)`);
  } else {
    pass('damage-type-coverage', `Found ${poisonItems.length} items with poison damage type`);
  }
}

// Test 7: Verify character stat consistency
console.log('Testing character stats...');

const expectedStats = {
  // Bead 14: baseDelay is the §5.3 per-mobile BASE (the shot cost is a separate
  // term now), so the snapshot is the BASE_DELAY_TABLE value.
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

// Test 8: Verify item data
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

// Test 9: Verify character pools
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

// Test 10: Verify ultimate and signature flags
console.log('Testing item flags...');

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

console.log(`\nRan ${checks} gameplay checks`);

if (issues.length === 0) {
  console.log(`\n✅ ALL GAMEPLAY TESTS PASSED — ${checks} checks in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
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
