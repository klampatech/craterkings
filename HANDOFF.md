# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---


## Work done — bead 17: the GunBound HUD (client-only)

- **Roster** (`updateHUD()`): your own row prints your **absolute** delay and is
  marked `.me`; every other row prints the **signed difference** from yours
  (`+250` = 250 later than me). `signed(0)` prints `+0`, matching C's `%+d`.
- **Power meter: ramp and hold.** `CHARGE_SECONDS = 3`; `this.power =
  Math.min(100, this.power + (100 / CHARGE_SECONDS) * dt)`; the `chargeDir`
  ping-pong is gone, so the bar fills to 100 and stays. The previous-power slit
  now marks a value you can read and repeat.
- **Dial**: `this.char` was never assigned, so `CHARACTERS[this.char]` was
  undefined and the legal arc and true band **never drew** (and `clampAimDeg()`
  got no character). It is now a derived getter off the player record.
- **Spec**: `docs/specs/controls-and-aiming.md` §3.2a records the new meter, the
  CK-008 conflict and the decision. Notches and the zero-power floor unchanged.
- **`test/hud-fidelity.mjs`** (new, browser): ✅ **13/13**, 3/3 runs. **Merged: PR #66, sha `54aeafe`.** On
  `origin/main` @ `cbec0fa` it is **6/12** — absolute roster (`16`, `741`),
  oscillating meter (`18 → 36 → … → 92 → 74 → … → 16`), no dial arc/band.

### Suites (server on `PORT=3811`)

fuzz ✅ 5184 · gameplay ✅ 64 · interactions ✅ 105 · razor ✅ · tells-dedupe ✅ ·
weapon-contract ✅ 251 · perfect-shot ✅ 24/24 · smoke ✅ ·
playthrough-ws ✅ CLEAN (0 err, 0 stall) ·
playtest ⚠️ flake (`PASS / PASS / 1 FAILED` over 3 runs) ·
e2e TEST 1 ✅ 3/3, TEST 2 ❌ 3/3 action-cap flake (CK-033).

## Next task

- **Bead 21 — improvement cycle 12** (`~/.hermes/state/craterkings/queue/21-improvement-cycle-12.md`)
  is next in queue order.
- **Still open, unmerged**: bead 14 (PR #63, turn economy, suite 9/17) and bead
  16 (PR #65, weather, suite 14/18) — both mid-flight, both recorded in their
  scorecards. Do not describe them as done.
- **CK-033 open**: `e2e.js` TEST 2 and `facing.mjs` are random-terrain coin flips
  that reproduce on `main`.
