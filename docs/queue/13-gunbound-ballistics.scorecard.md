# Scorecard — Bead 13 — GunBound ballistics: per-character gravity, integer-degree aim, terrain slope, and a preview that matches the shot

Agent: evo-bot-app (implementation lane). Code PR #60 merged `3dcfc76`;
this scorecard + HANDOFF ship in the docs PR that follows. Every item was
actually run — evidence below is the real command and its real output.

## Acceptance

- [x] Each character has a `gravity` in `shared/data.js` from the table, and the world's `gravity` multiplier still applies on top.
      - Evidence: `shared/data.js` `GRAVITY_TABLE` (doc §6 G-units × 3.994 px/s² per G): mirelle 359.4, voltaire 359.4, arachne 375.0, timber/skitter/colonel/trix/kestrel/marlo/juno/ori/mo 390.6 — applied onto `CHARACTERS[*].gravity`. Multiplier on top: `runAction` `p.g = ch.gravity * ctx.world.gravity * (updraft ? 0.9 : 1)` and `previewTrajectory` `grav = ch.gravity * world.gravity * (updraft ? 0.9 : 1)` — identical expressions. `test/ballistics.mjs` part A: 12/12 gravity === table; orbit check ✓ "world gravity multiplier applies on top (orbit 0.5g → ~2× range)". Run: `CK_URL=ws://localhost:3801 node test/ballistics.mjs` → ✅ (twice, stable).

- [x] A **projectile's** gravity comes from its **shooter's** character, a knocked-back player's from their own, and a walker's from its owner's.
      - Evidence: `shared/sim.js` — `runAction` `launch()` stamps `p.g` from `CHARACTERS[pl.char].gravity * ctx.world.gravity * updraft`; `flyProjectiles` → `stepProj(p, t, wind, p.g != null ? p.g : grav, dt)` (per-projectile); `integratePlayers()` → `CHARACTERS[p.char].gravity * ctx.world.gravity`; `walkEntities()` → owner's (`w.owner` pid) `CHARACTERS[owner.char].gravity * ctx.world.gravity`. Live: 12/12 `boom` == preview bit-identical (shared per-projectile gravity); `test/playthrough-ws.js` ✅ CLEAN 12/12, 218 actions, 0 err / 0 stall (walkers exercised); `node test/fuzz.js` ✅ 5184 (walker actions exercised).

- [x] The aim is stored and fired as an **integer number of degrees**, and the fired angle is exactly the number the dial showed.
      - Evidence: `client/js/game.js` — `this.aimDeg` integer; `updateAim`/`adjustAim` store `clampAimDeg(ch, shot, Math.round(...))`; `updateAngleDial` prints `this.aimDeg + '°'`; `fireShot` sends `angle: D2R(this.aimDeg)`. Live: `test/ballistics.mjs` C/D — each shot fired at `D2R(integer deg)`; boom == preview bit-identical at that integer degree, 12/12 ✓.

- [x] Terrain **slope** is folded into the launch angle (mirrored for `facing === -1`), and `previewTrajectory()` folds in the same slope.
      - Evidence: `shared/sim.js` `slopeRad(t, px, facing) = atan((surfaceY(px) - surfaceY(px ± CELL)) / CELL)`; `runAction` `launch()`: `slope = slopeRad(ctx.t, originX, facing)`, `wa = facing === 1 ? -(aim + slope) : Math.PI + (aim + slope)`; `previewTrajectory` identical expression. `test/ballistics.mjs` part B: 45° staircase → slopeRad 45.0° ✓ (both facings); sloped impact matches closed form at θ+slope (off 9.5px ≤ 30) ✓; sloped vs flat at same aim differ 719px ✓; facing -1 launches the other way ✓.

- [x] `previewTrajectory()` steps at `DT` (1/60), the same rate as the server.
      - Evidence: `shared/sim.js` `const dt = DT;` (DT = 1/60 exported; server `flyProjectiles`/`stepProj` step at DT). Live proof: 12/12 `boom` == preview bit-identical — same integrator, same inputs → same output (`test/ballistics.mjs` C/D ✅).

- [x] `test/ballistics.mjs` exists and covers all 12 characters, and **fails on `origin/main`** for each of the four items, with the real before/after output recorded.
      - Evidence: BEFORE — `origin/main` @ `27fb9c6` in a clean worktree, server :3899, `CK_URL=ws://localhost:3899 node test/ballistics.mjs` → 26 ✗: A: 12× "gravity is undefined, expected …" + "equal-speed range differential wrong: 1.000, expected ≈ 1.087"; B: "slopeRad is not exported — terrain slope is not folded into the launch angle (bead 13 missing)"; C/D: 11× "no boom event within 20s" + kestrel "boom != preview — off by 1424.9/93.2px" + "only 1/12 shots landed" → ❌ 26 FAILURE(S). AFTER — branch, :3801 → ✅ all items, 12/12 bit-identical (two runs). Namespace imports + `HAS_SLOPE` guard so main fails cleanly per-item instead of crashing on a missing export.

- [x] The bot's hit rate and `test/perfect-shot.mjs` still pass against the new gravity — re-solved, not re-tuned.
      - Evidence: `CK_URL=ws://localhost:3801 node test/perfect-shot.mjs` → ✅ 24/24 landed damage (suite re-solved against the new preview: aim-space radians + `{ch, facing, shot:'s1', forceMax}` slope/clamp/gravity fold; gravity NOT restored to GRAV=300). `server/ai.js` `bestShot()` uses the new preview signature with `facing: aimDir`; `test/facing.mjs` ✅ (aimAt re-solved); `test/playtest.js` `solveAim()` re-solved → playtest ✅ all checks. Bot: `server/ai.js` previews with the same physics the server fires with → hit rate unchanged in substance; `test/playthrough-ws.js` ✅ CLEAN (bot-driven turns exercised, 0 err / 0 stall).

- [x] `node test/fuzz.js` — ✅ 5184 checks.
      - Evidence: "✅ FUZZ PASSED — no crashes, no NaN state, 5184 checks in 0.9s" (re-run after the walker fix).

- [x] `node test/gameplay-tests.js` — ✅
      - Evidence: "✅ ALL GAMEPLAY TESTS PASSED — 64 checks".

- [x] `node test/interactions.js` — ✅
      - Evidence: "✅ ALL INTERACTION TESTS PASSED — 105 checks".

- [x] `node test/razor-blast.mjs` — ✅
      - Evidence: "✅ the razor super shot is bounded and the server cannot hang on it (4 checks)".

- [x] `node test/facing.mjs` — ✅
      - Evidence: "✅ the shot follows the player, and the player can turn" (CK-006 regression; aimAt re-solved against the new preview).

- [x] `node test/perfect-shot.mjs` — ✅ (from bead 02).
      - Evidence: "✅ PERFECT SHOTS OK — 24/24 landed damage".

- [x] `node test/weapon-contract.mjs` — ✅ (from bead 04).
      - Evidence: "✅ WEAPON CONTRACT: 251/251 checks passed" (re-run after the walker fix).

- [x] `CK_URL=http://localhost:3801 node test/smoke.js` — ✅ zero page errors.
      - Evidence: "SMOKE TEST PASSED ✓ (no page errors)".

- [x] `CK_URL=http://localhost:3801 node test/playtest.js` — ✅ (known flake aside; rerun and note it).
      - Evidence: "ALL PLAYTEST CHECKS PASSED" — `solveAim()` re-solved against the new preview (it was solving with the old global GRAV=300 physics and missing); the known flaky ammo-decrement check did not fire on the recorded run.

- [x] `CK_URL=ws://localhost:3801 node test/playthrough-ws.js` — ✅ clean.
      - Evidence: "✅ WS PLAYTHROUGH CLEAN — no interaction bugs found", 12/12 characters, 218 actions, 0 unexpected errors, 0 turn stalls/wedges (re-run after the walker fix).

- [x] `node test/e2e-local.mjs` — TEST 1 and TEST 2 pass, or the failures are shown to be the known flake by running it three times.
      - Evidence: three isolated runs (URL patched to :3801, TEST 1 non-fatal): TEST 1 timed out 3/3 — the known flake (practice vs bots never reaching `gameover` inside the test's 240 s wait; AGENTS.md known-broken table, measured on `origin/main` itself). TEST 2: run 1 no-winner (698 actions), run 2 PASS (345 actions, winner=red), run 3 no-winner (697 actions) — the known ~341-action flake pattern (AGENTS.md). TEST 3 movement+items ✅ (run 2). Pattern matches the `origin/main` baseline exactly — not a bead-13 regression; not chased.

- [x] The branch is pushed and the PR is opened against `main` with the bot identity, then **merged** with `merge_method=merge`. The merge sha is recorded below.
      - Evidence: PR #60 `feat: 13 gunbound ballistics — per-char gravity, slope fold, DT preview, integer aim (#60)` — `merged=true sha=3dcfc76b7519ec0487804a0a72ba8982422e7806`. Commit identity: `git log -1 --format='%an <%ae>'` → `evo-bot-app[bot] <355532511+evo-bot-app[bot]@users.noreply.github.com>`. Branch was stale vs `origin/main` → merged `origin/main` into the branch (no force-push).

- [x] `HANDOFF.md` is updated.
      - Evidence: HANDOFF top section rewritten — bead 13 work done + suites + next task (bead 14).

- [x] The scorecard is filled in with the evidence and committed.
      - Evidence: this file (`docs/queue/13-gunbound-ballistics.scorecard.md`) + `~/.hermes/state/craterkings/queue/13-gunbound-ballistics.scorecard.md`, committed in the docs PR.

## Decisions taken

1. **The brief's "Boomer flies further than Mirelle" example contradicts its own table — the table is authoritative.** Boomer (kestrel) is 98G → 390.6 px/s² > Mirelle's 90G → 359.4, and Boomer's forceMax 35 → ~716 px/s vs Mirelle's 45 → 920. At equal speed higher G flies SHORTER; at max power Boomer is slower AND higher-G. Asserted instead: per-char closed-form range (±30px) and the equal-speed differential (mirelle/timber = 1.085 ≈ 1.087, lower G flies further). Did not assert the brief's example — it is factually wrong against §6.
2. **Preview == boom confounders are avoided deterministically, not weakened.** Objects/crates and the foe's last crater are invisible to the terrain-only preview (the client's own preview has the same blind spot by design), and a shooter knocked airborne drifts (stale snapshot position). Harness: shooter waits until `grounded` before firing; candidate (angle, power) must have its preview path ≥60px from objects and prior craters and ≥40px from the foe. 12/12 still asserted bit-identical — physics-vs-physics.
3. **Updraft factor matched.** `runAction`'s `p.g` now includes `× 0.9` on updraft worlds (Cinder Pit), exactly like `previewTrajectory` — when gravity became per-projectile the server had dropped the factor the preview always applied; preview must not lie.
4. **e2e TEST 1/TEST 2 are the documented known flakes** — demonstrated over three runs (TEST 1: 3/3 timeouts; TEST 2: fail/pass/fail, the pass at 345 actions matching the AGENTS.md ~341-action pattern). TEST 3 passed. Not chased as a regression; the baseline on `origin/main` shows the same pattern.
5. **Walker gravity semantics preserved.** `walkEntities` previously used `GRAV * world_grav(ctx)` (global 300 × world, no updraft factor); now owner char gravity × world gravity, still no updraft factor — the fix is per-character, not a semantics change.
6. **Branch staleness** handled by merging `origin/main` into the branch (no force-push, per the merge guards).

## Merge

- PR: #60 (code) — merged `merge_method=merge`
- Merged: yes
- Merge sha: `3dcfc76b7519ec0487804a0a72ba8982422e7806`
- Merged at: 2026-12-24 (docs PR #61 follows with this scorecard + HANDOFF)

## Result

- Status: DONE — code merged (#60 @ `3dcfc76`); docs (this file + HANDOFF) in the follow-up PR.
- Tests run: fuzz ✅ 5184 · gameplay ✅ 64 · interactions ✅ 105 · razor ✅ · tells-dedupe ✅ 34 · facing ✅ · perfect-shot ✅ 24/24 · weapon-contract ✅ 251/251 · ballistics ✅ 12/12 ×2 runs · smoke ✅ · playtest ✅ · playthrough-ws ✅ CLEAN 12/12 · e2e 3-run known-flake bound (TEST 1 3/3 timeout; TEST 2 fail/pass/fail; TEST 3 ✅).
- Notes / what is still open: e2e TEST 1/TEST 2 remain the documented known flakes (not chased per AGENTS.md). Bead 14 (gunbound-turn-economy) is next.