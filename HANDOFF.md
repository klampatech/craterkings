# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---


## Work done — bead 31: the server no longer drops actions silently

`server/server.js` `handleAction()` now **reports** a dropped action instead of
`break`ing into silence:

```js
if (!room?.match) return send(ws, { t: 'stale', msg: 'No live match — action not applied', action: m.t });
if (room.match.over) return send(ws, { t: 'stale', msg: 'Match over — action not applied', action: m.t });
```

`Match.over` is the flag `finish()` already sets — no new state, no second
source of truth. `test/playtest-matrix.mjs` records `gameover` and asserts the
server **reports** it; the ammo assertion is not weakened.

- `node test/playtest-matrix.mjs` → **120/120 on 3/3 runs**.
- Gates: fuzz ✅ 5184 · gameplay ✅ 64 · interactions ✅ 105 · razor ✅ ·
  tells-dedupe ✅ 34 · weapon-contract ✅ 251 · perfect-shot ✅ 24/24 ·
  abilities ✅ 19/19 · smoke ✅ · playthrough-ws ✅ CLEAN.
- ⚠️ `test/playtest.js` → `PASSED / 2 FAILED / 1 FAILED` over 3 runs — the
  documented flake, not caused by this change (the `stale` message only fires
  for actions with no live match, which `playtest.js` does not exercise).

**PR #70 merged**: sha `c8f5e62d1c433c3e7d79bd9d5b28fcdf6cfca021`,
merged_at 2026-12-25T06:23:51Z (read back from `gh pr view 70`).

## Next task

- **Bead 32** (`~/.hermes/state/craterkings/queue/32-stale-feedback-client.md`)
  — show the `stale` feedback in the client (same notice channel), and prove it.
- **Still open and unmerged**: PR #63 (bead 14, turn economy, suite 9/17),
  PR #65 (bead 16, weather, suite 14/18). **Do not describe either as done.**
- **CK-035 filed**; **CK-033 open**.

## Work done — bead 14 (MID-FLIGHT): the GunBound turn economy

**NOT merged.** The five rules are implemented; `test/turn-economy.mjs` is 9/17 —
five of the nine reds are harness races in the new suite, not game defects. The
merge guard forbids merging a red suite, so PR is left open. Scorecard:
`docs/queue/14-gunbound-turn-economy.scorecard.md`.

- **`shared/data.js`**: `TURN_TIME` 30 → **20** (§4.2); `BASE_DELAY_TABLE`
  (§5.3 per-mobile base) and `SHOT_COST_TABLE` (`{s1:250, s2, ss:800}`) applied to
  `CHARACTERS[*]`; `ITEMS[*].carry` = `clamp(round(delay/4), 10, 60)` — the carry
  tax for what you *hold*, charged every turn.
- **`shared/sim.js`**: shot cost = `ch.shotCost[shot]`, SS = `ch.shotCost.ss`,
  move = `ch.baseDelay` only (**no per-step term**, §4.5).
- **`server/server.js`**: `carryTax()` charged on the shot, item and pass paths;
  `beginTurn()` sets `ssReady` from the lock and counts `ssLock` down once per own
  turn (5 → 0 = ready on the fifth); the SS-ready gate now tests
  `action.kind === 'ss' || (action.kind === 'shot' && action.shot === 'ss')` —
  it was **dead** on `{t:'ss'}`, so every Super Shot was accepted, ready or not;
  `startTimer()`'s human timeout is now a **pass costing 200**, not a free weak
  shot; the move handler no longer adds `30 * steps`.
- **`client/js/game.js`**: fallback timer 30 → 20.
- **`test/turn-economy.mjs`** (new, 17 checks) covers all six items.
- **Snapshots updated, not weakened**: `gameplay-tests.js` (64 ✓) and
  `weapon-contract.mjs` (251 ✓) now assert the §5.3 table instead of the old
  `baseDelay` 680–720 / `600+base`.

### Suites (`PORT=3811`, never `:3702`)

fuzz ✅ 5184 · gameplay ✅ 64 · interactions ✅ 105 · razor ✅ · tells-dedupe ✅ ·
weapon-contract ✅ 251 · perfect-shot ✅ 24/24 · smoke ✅ ·
playthrough-ws ✅ CLEAN (213 actions, 0 err, 0 stall) ·
**turn-economy ❌ 9/17** · facing ⚠️ 2/3 (CK-033 coin flip) ·
playtest ⚠️ flake (`3/2/0` failures over 3 runs).

## Next task

- **Finish bead 14** (`~/.hermes/state/craterkings/queue/14-gunbound-turn-economy.md`):
  fix the `turn-economy.mjs` harness so every assertion reads the `state`
  broadcast that follows the action (not a fixed sleep) and uses the same
  snapshot the server used; make the SS-lock sequence collect the shooter's own
  turns deterministically. Target 17/17, re-run the gate, then merge. Do not
  weaken the checks.
- **CK-033 open** (`facing.mjs` / `e2e.js` terrain luck) from bead 13z.
- Bead 13z merged `43dc91e` (PR #62): CK-031 polarity ledge test, CK-032 walker
  gravity, aim solvers on the new physics.
