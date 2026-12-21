# Crater Kings - Critical Gameplay & Combat Bugs Found

## Bug #1: Shield Damage Doesn't Overflow to HP (CRITICAL)

**Location:** `shared/sim.js` lines 182-203, function `applyDamageChar`

**Issue:** When a character with Shield armor takes more damage than their remaining shield, the excess damage is NOT applied to HP. The damage is simply lost.

**Expected behavior:**
- 100 explosive damage on 50 shield = 50 shield lost, 50 HP lost

**Actual behavior:**
- 100 explosive damage on 50 shield = 50 shield lost, **0 HP lost**

**Code:**
```javascript
export function applyDamageChar(p, amount, dmgType, opts = {}) {
  const ch = CHARACTERS[p.char];
  let amt = amount * armorMult(ch.armor, dmgType, { frostStacks: p.frost || 0 });
  let hpLost = 0, shieldLost = 0;
  if (ch.armor === 'Shield' && p.shield > 0) {
    let shieldDmg = amt * (dmgType === 'arcane' ? (opts.isSS ? 2 : 1.5) : 1);
    shieldLost = Math.min(p.shield, shieldDmg);
    p.shield -= shieldLost;
    amt -= shieldDmg;  // BUG: This can make amt negative, but then it's used for HP damage
  }
  // ... rest of function
  hpLost = Math.min(p.hp, amt);
  p.hp -= hpLost;
  return { hpLost, shieldLost, total: hpLost + shieldLost };
}
```

**Impact:** Characters with Shield armor (Mirelle, Voltaire) are effectively immune to damage when their shield is partially depleted. A character with 50 shield will never lose HP from the first 100 damage, making them much tankier than intended.

**Fix needed:** The calculation should be:
```javascript
let shieldDmg = amt * (dmgType === 'arcane' ? (opts.isSS ? 2 : 1.5) : 1);
let actualShieldDmg = Math.min(p.shield, shieldDmg);
shieldLost = actualShieldDmg;
p.shield -= actualShieldDmg;
amt -= actualShieldDmg;  // Only subtract what the shield actually absorbed
```

---

## Bug #2: No Electric Damage Type Items (DESIGN ISSUE)

**Location:** `shared/data.js`

**Issue:** The game defines "electric" as a damage type, but **no items use this damage type**. Only characters (Voltaire) deal electric damage.

**Evidence:**
```javascript
const types = new Set();
for (const item of Object.values(ITEMS)) {
  types.add(item.type);
}
// Result: explosive, fire, arcane, impact, frost, poison
// Missing: electric, poison (partially)
```

**Impact:**
- Voltaire's "Capacitor" passive is the only source of electric damage
- The electric weakness (Mech vs electric: x1.25) can only be triggered by Voltaire
- Reduces strategic variety in damage types

---

## Bug #3: Poison Damage Type Underutilized

**Location:** `shared/data.js`

**Issue:** The "poison" damage type exists but is only used by 2 items (Toxin Run and Spiderlings).

**Items using poison:**
- Toxin Run: 20 damage, poison cloud
- Spiderlings: 50 damage, poison

This is a minor design issue but limits strategic options.

---

## Summary of Issues Found

### Critical
1. **Shield damage calculation bug** - damage overflow doesn't work, making shield characters overpowered

### Design Issues  
2. **Electric damage type** has no items, only one character (Voltaire)
3. **Poison damage type** is underutilized (only 2 items)

### Recommendations

1. **Fix the shield damage calculation immediately** - this is a game-breaking bug
2. Consider adding more electric damage items (e.g., Shock Prod should maybe deal electric damage? Currently it does but isn't in the item data)
3. Review damage type balance and ensure all types are used by at least 2-3 items
4. Add comprehensive unit tests for damage calculations before any new features
