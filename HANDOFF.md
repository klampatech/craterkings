# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---


## Work done — bead 15: GunBound wind (integer force, direction, per-turn drift)

Bead 14 is **still unmerged** (PR #63). Bead 15 is on its own branch off
`origin/main` (`feat/ck-15-wind`) so the two PRs stay separate.
**Bead 15 is merged: PR #64, sha `cbec0fa`.**

- **`shared/data.js`**: `WIND_PROFILES` are integer forces on the original's
  0-25 scale — `steady 6-17`, `strong 11-25`, `gusty 3-22`, `updraft 3-11`,
  `none 0` — each with a `dir`; `'up'` (the `updraft` world) blows straight up at
  90°, a real vertical wind instead of a misnomer. New `WIND_DRIFT =
  [-1,0,+1,0,+1,0,-1,0]`.
- **`shared/sim.js`**: `WIND_ACCEL` 7.5 → **2.7** so `25 × 2.7 = 67.5 == 9 × 7.5`
  — **the scale changed, not the strength**. New `windVec(wind)` returns both
  components (`ax = f·k·cos θ`, `ay = −f·k·sin θ`; y is down, so 90° lifts), and
  it is used by **both** `stepProj()` and `previewTrajectory()` — the preview and
  the server agree bit-for-bit. A bare number is still a horizontal wind, so every
  existing call site and test keeps working.
- **`server/server.js`**: `rollWind()` returns `{force:int, angle}`; the angle is
  rolled once for the match (updraft → 90°, horizontal → 0 or 180, as before)
  and the force **drifts by ±1 every turn** on the cycle in `beginTurn()`,
  clamped 0-25. The per-round reroll in `endRound()` is gone — you must read the
  gauge before every shot.
- **`client/js/game.js`**: the gauge prints `Wind <force> @ <angle>°` and
  rotates the arrow along the vector (`rotate(-angle)`; an updraft points up).
  A legacy bare number still renders.
- **CK-034 fixed — a real pre-existing bug**: `server/ai.js` `Bot.fire()` read
  `action.shot` one line before `let action = null` (TDZ), so **every** bot shot
  threw and fell back to a fixed weak `s1` — the bot landed essentially no
  damage. It now passes `'s1'`. Evidence: 20+ `bot error ReferenceError: Cannot
  access 'action' before initialization at Bot.fire (server/ai.js:76)` per
  practice match on `origin/main` @ `43dc91e`; 0 after.

### Suites (server on `PORT=3811`, never `:3702`)

| suite | result |
|---|---|
| **wind** (new) | ✅ **20/20**, 3/3 runs — integer force 0-25, angle fixed, ±1 drift on the cycle, vertical lift, preview == sim, bot lands damage, gauge prints force+angle and rotates |
| fuzz | ✅ 5184 · gameplay ✅ 64 · interactions ✅ 105 · razor ✅ · tells-dedupe ✅ 34 |
| weapon-contract | ✅ 251 · perfect-shot ✅ 24/24 · smoke ✅ no page errors |
| playthrough-ws | ✅ CLEAN — 0 errors, 0 stalls, 0 bot errors |
| playtest | ⚠️ flake — `3 FAILED / PASSED / PASSED / 2 FAILED` over 4 runs (`AGENTS.md` known flake) |
| facing | ⚠️ 1/3 — the CK-033 random-terrain coin flip |
| e2e | TEST 1 ✅ 3/3 (`GAME OVER: winner=blue/blue/red`); TEST 2 ❌ 3/3 `winner=undefined` at ~698 actions — the documented action-cap flake (CK-033) |

**On `origin/main` the wind suite fails immediately** — `The requested module
'../shared/data.js' does not provide an export named 'WIND_DRIFT'` — so every
item fails before/after, as the bead requires.

## Next task

- **Bead 14 is still open** (`~/.hermes/state/craterkings/queue/14-gunbound-turn-economy.md`,
  PR #63): the turn economy landed but `test/turn-economy.mjs` is 9/17 — five
  reds are harness races in the new suite. Fix the harness to assert off the
  post-action `state` broadcast, reach 17/17, re-run the gate, then merge.
- **CK-033 open**: `facing.mjs` and `e2e.js` TEST 2 are random-terrain coin
  flips that reproduce on `main`. Do not weaken them.
- **CK-034 resolved here**: the bot TDZ bug (see above).
- Bead 13z merged `43dc91e` (PR #62).
