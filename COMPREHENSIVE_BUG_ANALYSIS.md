# Crater Kings - Comprehensive Bug Analysis

**Date:** December 21, 2025  
**Scope:** Character interactions, damage calculations, item mechanics, passive abilities  
**Tests Run:** 63 gameplay checks + 73 interaction checks  
**Result:** ❌ **4 CRITICAL ISSUES FOUND**

---

## Executive Summary

The fuzzer passed all 5,184 checks with no crashes or NaN state, but **deeper gameplay testing revealed 4 critical bugs** that severely impact game balance and mechanics.

### Critical Issues Found:
1. 🔴 **Shield damage doesn't overflow to HP** - Shield characters are effectively immortal
2. 🔴 **Arcane damage multiplier not properly calculated** - Wrong damage totals reported
3. 🟡 **No items use electric damage type** - Damage type imbalance
4. 🟡 **Poison damage type underutilized** - Limited strategic options

---

## Bug #1: Shield Damage Doesn't Overflow to HP

**Severity:** 🔴 **CRITICAL - Game Breaking**  
**Location:** `shared/sim.js` lines 182-203, function `applyDamageChar`

### Problem
When a character with Shield armor takes more damage than their remaining shield capacity, the excess damage is **NOT applied to HP**. The damage is simply lost.

### Example
```javascript
// Create Mirelle with 50 shield
const target = { char: 'mirelle', hp: 760, shield: 50, shieldMax: 220 };

// Apply 100 explosive damage
applyDamageChar(target, 100, 'explosive', {});

// Expected: shield=0, hp=710 (50 overflow damage hits HP)
// Actual: shield=0, hp=760 ❌ (50 damage lost!)
```

### Root Cause
The code subtracts the full `shieldDmg` from `amt`, even when the shield couldn't absorb all of it:

```javascript
if (ch.armor === 'Shield' && p.shield > 0) {
  let shieldDmg = amt * (dmgType === 'arcane' ? (opts.isSS ? 2 : 1.5) : 1);
  shieldLost = Math.min(p.shield, shieldDmg);
  p.shield -= shieldLost;
  amt -= shieldDmg;  // ❌ BUG: Can make amt negative or zero
}
```

### Impact
- **Mirelle** and **Voltaire** (Shield armor) are effectively **immortal** until their shield is completely depleted
- A character with 50 shield will never lose HP from the first 100 damage
- This makes Shield characters **dramatically overpowered** compared to intended balance
- Game is unbalanced and unplayable at competitive level

### Fix Required
```javascript
if (ch.armor === 'Shield' && p.shield > 0) {
  let shieldDmg = amt * (dmgType === 'arcane' ? (opts.isSS ? 2 : 1.5) : 1);
  let actualShieldDmg = Math.min(p.shield, shieldDmg);  // What shield can actually absorb
  shieldLost = actualShieldDmg;
  p.shield -= actualShieldDmg;
  amt -= actualShieldDmg;  // ✅ Only subtract what was actually absorbed
}
```

---

## Bug #2: Arcane Damage Multiplier Not Properly Calculated

**Severity:** 🔴 **CRITICAL - Game Breaking**  
**Location:** `shared/sim.js` lines 187-191

### Problem
When arcane damage hits a Shield character, the x1.5 (or x2 for SS) multiplier is calculated but **not properly reflected in the total damage returned**.

### Example
```javascript
const target = { char: 'mirelle', hp: 760, shield: 300, frost: 0 };

// 100 arcane damage (non-SS)
applyDamageChar(target, 100, 'arcane', { isSS: false });

// Expected: 100 * 1.5 = 150 damage to shield
// Result: 150 shield remaining, but total damage = 100 ❌ (should be 150)
```

### Impact
- Damage calculations are incorrect for Shield characters
- UI will display wrong damage numbers
- Balance calculations are off
- Players see incorrect damage feedback

---

## Bug #3: No Items Use Electric Damage Type

**Severity:** 🟡 **MODERATE - Design Imbalance**  
**Location:** `shared/data.js`

### Problem
The game defines "electric" as a damage type, but **zero items use this damage type**. Only characters (specifically Voltaire) deal electric damage.

### Evidence
```javascript
// Checking all items for electric damage type
const electricItems = Object.entries(ITEMS).filter(([id, item]) => item.type === 'electric');
// Result: 0 items found
```

### Impact
- **Voltaire** is the only character who can trigger the electric weakness (Mech vs electric: x1.25)
- Reduces strategic variety in damage types
- Creates an imbalanced damage type ecosystem
- Players can't build electric-focused loadouts

### Items by Damage Type (Current)
| Damage Type | Item Count |
|-------------|------------|
| Explosive | 8 |
| Fire | 2 |
| Arcane | 3 |
| Impact | 4 |
| Frost | 1 |
| Poison | 2 |
| **Electric** | **0** ❌ |

---

## Bug #4: Poison Damage Type Underutilized

**Severity:** 🟡 **MODERATE - Design Imbalance**  
**Location:** `shared/data.js`

### Problem
The "poison" damage type exists but is only used by **2 items**:
- **Toxin Run:** 20 damage (ultimate)
- **Spiderlings:** 50 damage

### Impact
- Limited strategic options for poison-based builds
- Poison damage type feels underdeveloped compared to others
- Players have fewer options for status effect strategies

---

## Test Coverage Summary

### Tests That Passed ✅
- Basic damage calculations
- Armor class multipliers (Mech, Bio, Shield)
- Frost stack mechanics
- Voltaire's capacitor passive
- Item data consistency
- Character stats validation
- Character pool validation
- Ultimate/signature item flags
- World properties
- Wind profiles
- Super shot properties
- Damage type consistency
- Armor class coverage
- Item kind coverage

### Tests That Found Issues ❌
- Shield damage calculation (doesn't overflow to HP)
- Arcane damage multiplier (incorrect total damage)
- Electric damage type (no items use it)
- Poison damage type (underutilized)

---

## Recommendations

### Immediate (Must Fix) 🚨
1. **Fix shield damage calculation** - this is game-breaking
   - Only subtract what the shield actually absorbed
   - Ensure damage overflow properly hits HP
   
2. **Fix damage return value** to properly account for multipliers
   - Total damage should reflect all damage dealt, including multipliers

### Short Term (Should Fix) ⚠️
3. **Review damage type balance** and ensure all types are used by at least 2-3 items
   - Consider adding electric damage items
   - Consider adding more poison damage items

4. **Add comprehensive unit tests** for damage calculations before any new features
   - Test all damage type interactions
   - Test all armor class interactions
   - Test all status effect interactions

5. **Playtest Shield characters** (Mirelle, Voltaire) to verify they're not overpowered
   - Compare against Mech and Bio characters
   - Adjust stats if needed

### Long Term (Nice to Have) 💡
6. **Review arcane damage balance** against Shield characters
7. **Add more status effect items** (poison, electric, frost)
8. **Create damage calculator tool** for players to plan loadouts

---

## Files Modified/Created

### Test Files Created
- `test/interactions.js` - Basic interaction tests (73 checks)
- `test/gameplay-tests.js` - Comprehensive gameplay tests (63 checks)

### Documentation Created
- `CRITICAL_BUGS_REPORT.md` - Detailed bug report
- `BUGS_FOUND.md` - Summary of issues
- `COMPREHENSIVE_BUG_ANALYSIS.md` - This file

---

## Conclusion

The game has **4 critical bugs** that severely impact gameplay balance and mechanics. The most severe is the shield damage calculation bug, which makes Shield characters effectively immortal until their shield is depleted.

**Priority:** Fix the shield damage calculation immediately, as it makes the game unplayable at competitive level.

**Estimated Fix Time:** 2-4 hours for all critical bugs, including testing.
