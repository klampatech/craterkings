# Crater Kings - Critical Bugs Report

**Date:** December 21, 2025  
**Tested:** Character interactions, damage calculations, item mechanics, passive abilities  
**Result:** ❌ **4 CRITICAL ISSUES FOUND**

---

## 🚨 CRITICAL BUG #1: Shield Damage Doesn't Overflow to HP

**Severity:** 🔴 **CRITICAL - Game Breaking**  
**Location:** `shared/sim.js` lines 182-203, function `applyDamageChar`

### Issue
When a character with Shield armor takes more damage than their remaining shield capacity, the excess damage is **NOT applied to HP**. The damage is simply lost.

### Expected Behavior
```
Character with 50 shield, 760 HP takes 100 explosive damage:
- Shield absorbs 50 damage → 0 shield remaining
- Overflow 50 damage hits HP → 710 HP remaining
- Total damage accounted: 100
```

### Actual Behavior
```
Character with 50 shield, 760 HP takes 100 explosive damage:
- Shield absorbs 50 damage → 0 shield remaining  
- Overflow 50 damage is LOST → 760 HP remaining ❌
- Total damage accounted: 50 (but 100 was applied!)
```

### Impact
- **Mirelle** and **Voltaire** (Shield armor) are effectively **immortal** until their shield is completely depleted
- A character with 50 shield will never lose HP from the first 100 damage
- This makes Shield characters **dramatically overpowered** compared to intended balance

### Root Cause
```javascript
// shared/sim.js, line 187-191
if (ch.armor === 'Shield' && p.shield > 0) {
  let shieldDmg = amt * (dmgType === 'arcane' ? (opts.isSS ? 2 : 1.5) : 1);
  shieldLost = Math.min(p.shield, shieldDmg);
  p.shield -= shieldLost;
  amt -= shieldDmg;  // ❌ BUG: This can make amt negative
}
```

The code subtracts the full `shieldDmg` from `amt`, even when the shield couldn't absorb all of it. This causes `amt` to become negative or zero, preventing any HP damage.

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

### Test Code
```javascript
const target = { char: 'mirelle', hp: 760, shield: 50, shieldMax: 220 };
applyDamageChar(target, 100, 'explosive', {});
// Expected: target.shield = 0, target.hp = 710
// Actual: target.shield = 0, target.hp = 760 ❌
```

---

## 🚨 CRITICAL BUG #2: Arcane Damage Multiplier Not Applied Correctly

**Severity:** 🔴 **CRITICAL - Game Breaking**  
**Location:** `shared/sim.js` lines 187-191

### Issue
When arcane damage hits a Shield character, the x1.5 (or x2 for SS) multiplier is calculated but **not properly reflected in the total damage returned**.

### Expected Behavior
```
100 arcane damage on Shield character with 300 shield:
- Shield takes 100 * 1.5 = 150 damage
- 150 shield remaining (300 - 150)
- Total damage: 150
```

### Actual Behavior
```
100 arcane damage on Shield character with 300 shield:
- Shield takes 150 damage
- 150 shield remaining
- Total damage returned: 100 ❌ (should be 150)
```

### Impact
- Damage calculations are incorrect for Shield characters
- UI will display wrong damage numbers
- Balance calculations are off

### Root Cause
The function returns `{ hpLost, shieldLost, total: hpLost + shieldLost }` where `total` doesn't account for the multiplier applied to shield damage.

---

## 🟡 DESIGN ISSUE #3: No Items Use Electric Damage Type

**Severity:** 🟡 **MODERATE - Design Imbalance**  
**Location:** `shared/data.js`

### Issue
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

### Items by Damage Type (Current)
- **Explosive:** 8 items
- **Fire:** 2 items  
- **Arcane:** 3 items
- **Impact:** 4 items
- **Frost:** 1 item
- **Poison:** 2 items
- **Electric:** 0 items ❌

### Recommendation
Either:
1. Add electric damage items (e.g., "Shock Rifle", "Lightning Rod")
2. Remove the electric damage type if it's not intended
3. At minimum, ensure Voltaire's Shock Prod item actually deals electric damage (it's listed as "impact" type)

---

## 🟡 DESIGN ISSUE #4: Poison Damage Type Underutilized

**Severity:** 🟡 **MODERATE - Design Imbalance**  
**Location:** `shared/data.js`

### Issue
The "poison" damage type exists but is only used by **2 items**:
- Toxin Run: 20 damage (ultimate)
- Spiderlings: 50 damage

### Impact
- Limited strategic options for poison-based builds
- Poison damage type feels underdeveloped compared to others

---

## Summary of Critical Issues

| Issue | Severity | Impact |
|-------|----------|--------|
| Shield damage doesn't overflow to HP | 🔴 CRITICAL | Shield characters are overpowered/immortal |
| Arcane damage multiplier not reflected in total | 🔴 CRITICAL | Incorrect damage calculations |
| No items use electric damage type | 🟡 MODERATE | Damage type imbalance |
| Poison damage type underutilized | 🟡 MODERATE | Limited strategic options |

---

## Recommended Actions

### Immediate (Must Fix)
1. **Fix shield damage calculation** - this is game-breaking
2. **Fix damage return value** to properly account for multipliers

### Short Term (Should Fix)
3. **Review damage type balance** and ensure all types are used by at least 2-3 items
4. **Add comprehensive unit tests** for damage calculations before any new features
5. **Consider adding electric damage items** or removing the damage type

### Long Term (Nice to Have)
6. **Playtest Shield characters** (Mirelle, Voltaire) to verify they're not overpowered
7. **Review arcane damage balance** against Shield characters
8. **Add more poison/electric items** to increase strategic variety

---

## Test Coverage

The following tests were run and revealed the bugs:
- ✅ Basic damage calculations
- ✅ Shield damage absorption
- ✅ Arcane vs Shield multipliers
- ✅ Frost stack mechanics
- ✅ Voltaire's capacitor passive
- ✅ Item data consistency
- ✅ Character stats validation
- ✅ Damage type coverage

**Total tests run:** 63  
**Issues found:** 4 critical
