# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---


## Work done — bead 13z: the abilities regression from bead 13 + the stale aim solvers

`test/abilities.mjs` was 15/16 on `main` after bead 13 (PR #60, `3dcfc76`) —
`polarity: kb near ledge (0) > away (0)`. Deterministic, 3/3 runs. Two causes,
both fixed here.

- **CK-031 — the ledge test read the ground it had already carved.**
  `explode()` computed `edge` *after* `carveCircle()`, so the boom's own column
  was always a step and Polarity's +20 % was permanently on for every boom.
  `edge` is now read from the terrain the shot landed on, before the carve.
  The polarity case now fires two booms on identical ground at an identical
  aim — one within 120 px of a ledge step, one on flat — and compares the
  knockback **magnitude** (`hypot(vx, vy)`), because under the bead-13 solver
  `dx = 0` and `vx = 0` by construction. A third case asserts Mo (no
  Polarity) at the same ledge boom gets strictly less, so the 20 % is Juno's.
  The ability is not weakened: no check deleted, no `ok(true)`, no skipped case,
  gravity not restored to 300.
- **CK-032 — walker gravity was still the global `GRAV`.** `walkEntities()`
  used `GRAV * world_grav(ctx)` while every other projectile uses the shooter's
  own char gravity. It now takes the owner's `CHARACTERS[*].gravity`, the same
  expression `launch()` uses.
- **Stale aim solvers swept.** Every `previewTrajectory()` call in `test/` that
  models a player's shot now passes `{ ch, facing, shot, forceMax }` and aims in
  integer degrees: `abilities.mjs` (`landX`/`solveAim`/`findAim`),
  `flow-audit.mjs` `aimAt()`, `shot-visuals.mjs` `solvePower()` (it was
  sending `Math.PI - 0.5` as an *action* angle — a world angle, which the
  server now clamps), `e2e.js` `aimAt()` (also stopped reading `ch.aimDir` for
  the muzzle, CK-006). `ballistics.mjs` part C gained a world-gravity-multiplier
  check and a "wait for the shooter to land" guard. `facing.mjs`,
  `perfect-shot.mjs`, `playtest.js` were already correct.

### Suites (all run against `PORT=3811`, never `:3702`)

| suite | result |
|---|---|
| `abilities.mjs` | ✅ **19/19**, identical across 3 runs (was 15/16) |
| `fuzz.js` | ✅ 5184 checks, 0 issues |
| `gameplay-tests.js` | ✅ 64 · `interactions.js` ✅ 105 |
| `razor-blast.mjs` | ✅ bounded (radius 480 cap, no hang) |
| `tells-dedupe.mjs` | ✅ 13 tells × exactly once (34 checks) |
| `perfect-shot.mjs` | ✅ 24/24 landed damage |
| `weapon-contract.mjs` | ✅ 251/251 |
| `smoke.js` | ✅ no page errors |
| `playtest.js` | ✅ ALL CHECKS PASSED (incl. siegeRocket ammo this run) |
| `playthrough-ws.js` | ✅ CLEAN — 213 actions, 0 errors, 0 stalls |
| `flow-audit.mjs` | ✅ OK (solver re-solved, runs clean) |
| `shot-visuals.mjs` | ✅ 72 captures pairwise distinct |
| `ballistics.mjs` | part A/B ✅; part C/D 10/12 → **11/12** (was 10/12 on HEAD, flaky) |
| `facing.mjs` | ❌ **1/3 runs green — pre-existing coin flip**, filed as CK-033 |
| `e2e.js` (local copy) | ❌ TEST 1 `timeout waiting for gameover` — pre-existing, filed as CK-033 |

`facing.mjs` and `e2e.js` are **not chased**: both are random-terrain coin
flips that reproduce on `origin/main` (`b30e060`) as well. Evidence and the
rejected attempts are in `docs/BACKLOG.md` CK-033. Do not weaken them.

## Next task

- **Bead 14 — GunBound turn economy** (`~/.hermes/state/craterkings/queue/
  14-gunbound-turn-economy.md`). One bead at a time; do not stop and wait.
- **CK-033 is open** — the fixed-aim harnesses (`facing.mjs` TEST-2-shaped
  damage assertions, `e2e.js` TEST 1/2) are terrain luck. If a bead touches
  them, solve power onto the foe's column by bisection and never fire from a
  drifting position; do not weaken the assertions.
- **Carry-forward:** the live `:3702` server serves `~/Development/craterkings`;
  never write there. My own server was `:3801`/`:3811` — kill only a PID whose
  cwd is this worktree.
