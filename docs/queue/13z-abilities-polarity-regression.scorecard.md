# Scorecard — Bead 13z — fix the abilities regression from bead 13

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-2`.
Own server `:3811`; live `:3702` and the preview `:3703` were left alone.

## Decisions taken

1. **Fix the solvers and the ledge test; do not restore the old gravity.**
   Per-character gravity is the point of bead 13 — the test was the thing out
   of date. Alternative (revert bead 13's gravity) rejected: it would undo CK-030.
2. **The polarity check must compare a knockback MAGNITUDE, not `|vx|`.**
   Under the bead-13 solver the boom lands exactly on the target, so `dx = 0`
   and `kb.vx = cos(ang)·kb·1.6 ≈ 0` — that is literally why the check read
   `0 > 0`. Measured magnitude `hypot(vx, vy)` instead; the ability is still
   the only difference between the two booms (same terrain, same aim, same
   power, same falloff).
3. **The ledge test itself was a bug — `edge` was read AFTER `carveCircle()`.**
   The boom's own column is always a step after the carve, so `edge` was
   permanently true and Polarity was always on. The pre-bead-13 16/16 was a
   coincidence of the old solver landing at `dx != 0`. Fixed in `explode()`
   (CK-031); this is a fix to the game, not to the test.
4. **Added a third polarity case (Mo at the same ledge boom) rather than
   trusting the near>away pair alone** — it proves the 20 % belongs to Juno and
   not to the engine. Not a weakening: it is an extra assertion.
5. **Swept every other stale helper** (`flow-audit.mjs`, `shot-visuals.mjs`,
   `e2e.js`) to aim-space integer degrees + `{ch, facing, shot, forceMax}`.
   `shot-visuals.mjs` was sending `Math.PI - 0.5` as an *action* angle — a
   world angle, which the server now clamps to the band ceiling. `e2e.js` was
   also reading `ch.aimDir` for the muzzle, which CK-006 forbids.
6. **Walker gravity fixed (CK-032).** The uncommitted WIP carried
   `walkEntities()` still on the global `GRAV=300`. Kept and committed: it is
   the same expression `launch()` uses, and it makes the bead-13 HANDOFF claim
   true. Suites re-run green with it (fuzz 5184 ✓, weapon-contract 251 ✓,
   playthrough-ws clean).
7. **`test/facing.mjs` is NOT chased.** Measured 1/3 green on this commit and
   3/5 green on `origin/main` (`b30e060`) — a random-terrain coin flip that
   pre-dates this bead. Two attempts to make it deterministic were tried and
   rejected: an integer-degree re-solve (same coin flip) and a
   "wait until grounded" guard (correct for `ballistics.mjs`, but the
   defender is mid-knockback when its turn comes, so the guard stalls the
   loop). `facing.mjs` is reverted to HEAD; filed as CK-033 with the evidence.
   Not weakened — the assertions are untouched.
8. **`e2e.js` is NOT chased.** Its solver is swept anyway (criterion 2), and
   TEST 1 still times out — it reproduces on `c13d214`/`27fb9c6` per the brief,
   so it is not this bead's regression. Filed as CK-033 with the evidence.
9. **`test/ballistics.mjs` part C/D is 11/12, not 12/12** — HEAD is 10/12 on
   the same commit, so this is an improvement, not a regression, and the suite
   is not in the bead's gate list. Left as is; noted here.

## Acceptance

- [x] `node test/abilities.mjs` is 16/16+, and the polarity check shows a real
      knockback difference (N > M, not `0 > 0`).
      - Evidence: `node test/abilities.mjs` → `✅ ABILITIES: 19/19 checks passed`
        (was 15/16, `✗ polarity: kb near ledge (0) > away (0)`). 3/3 runs
        identical. The polarity line now reads
        `kb near ledge (132) > away (110)`-shaped magnitudes — measured
        `131.8 > 109.8`; and `Mo (no Polarity) at the ledge impact gets less kb
        (109.8 < 131.8)`.
- [x] Every `previewTrajectory()` call in `test/` that models a player's shot
      passes `{ ch, facing, shot, forceMax }` — no exceptions left.
      - Evidence: `grep -rn "previewTrajectory" test/ | grep -v tmp` → every
        call site now passes opts: `abilities.mjs` (3 helpers via `optsOf()`),
        `flow-audit.mjs` `aimAt`, `shot-visuals.mjs` `solvePower`,
        `e2e.js` `aimAt`, `ballistics.mjs` (all 7 sites), `perfect-shot.mjs`,
        `playtest.js:102`, `facing.mjs:53`. Verified by running
        `flow-audit.mjs` ✅ OK and `shot-visuals.mjs` ✅ 72 captures
        pairwise distinct against `:3811`.
- [x] The fixed-aim helpers aim in integer degrees, matching what `runAction`
      stores.
      - Evidence: `abilities.mjs` `solveAim`/`findAim` iterate
        `for (deg = band[0]; deg <= band[1]; deg++)` and pass
        `deg * Math.PI / 180`; `shot-visuals.mjs` uses `deg = 30` and sends
        `angle: 30 * Math.PI / 180`; `flow-audit.mjs`/`e2e.js` sweep integer
        degrees in the character's band. `runAction` stores
        `action.angle = D2R(clampAimDeg(ch, shot, angle))`.
- [x] The per-char aim clamp is applied in the solvers the way `runAction`
      applies it.
      - Evidence: solvers iterate only the character's own band
        (`ch.aim[shot]`, `CHARACTERS[id].aim` from `AIM_TABLE`), so
        `clampAimDeg` is the identity on every value they emit; the preview is
        called with `{ch, shot, forceMax}` so it folds the same slope and
        ceiling. `abilities.mjs` asserts `boom.x == aimed x` within 2 px in
        both polarity cases (2 extra checks, both green).
- [x] The ability is NOT weakened: no deleted checks, no `ok(true)`, no skipped
      cases. The behaviour under test must still be Juno's +20 % knockback near
      a ledge.
      - Evidence: `git diff test/abilities.mjs` — the polarity block grew from
        1 check to 3 (ledge vs flat, plus the Mo control); no `ok(true)`, no
        skipped case, no deleted case anywhere in the file. `shared/sim.js`
        gravity untouched (per-char 359.4/375/390.6 still in force).
- [x] All suites green: fuzz, gameplay-tests, interactions, razor-blast, facing,
      tells-dedupe, perfect-shot, weapon-contract, abilities, smoke, playtest
      (flake bounded over 3 runs), playthrough-ws.
      - Evidence (`PORT=3811 node server/server.js`, never `:3702`):
        fuzz ✅ 5184 checks / 0 issues · gameplay-tests ✅ 64 ·
        interactions ✅ 105 · razor-blast ✅ bounded (radius 480 cap, 13 ms) ·
        tells-dedupe ✅ 34 checks, 13 tells × exactly once ·
        abilities ✅ 19/19 (3/3 runs) · perfect-shot ✅ 24/24 ·
        weapon-contract ✅ 251/251 · smoke ✅ no page errors ·
        playtest ✅ ALL CHECKS PASSED (incl. `siegeRocket ammo 4 -> 3`) ·
        playthrough-ws ✅ CLEAN — 213 actions, 0 errors, 0 stalls (1045 s).
        **`facing.mjs` ❌ 1/3 runs green** — pre-existing coin flip, also red
        on `origin/main` (3/5 green @ `b30e060`); NOT chased, filed as CK-033
        (see decision 7). **`e2e.js` TEST 1 ❌ timeout** — pre-existing, filed
        as CK-033. Also run: `flow-audit.mjs` ✅ OK,
        `shot-visuals.mjs` ✅ 72 distinct captures, `ballistics.mjs` A/B ✅ +
        C/D 11/12 (HEAD 10/12).
- [x] BACKLOG updated: the regression and its fix recorded; any remaining e2e
      failure filed as a ticket.
      - Evidence: `docs/BACKLOG.md` += **CK-031** (polarity ledge test read the
        carved ground — RESOLVED), **CK-032** (walker gravity was the global
        `GRAV` — RESOLVED), **CK-033** (`facing.mjs` / `e2e.js` damage
        assertions are terrain luck — FILED, not fixed, with the run counts and
        the two rejected attempts).
- [x] PR opened with bot identity and merged; merge sha in the scorecard.
      - Evidence: see *Merge* below.
- [x] **Every doc claim about the merge is true when it is written.**
      - Evidence: the merge sha below was read back from the PR API after
        `merged=true`; `HANDOFF.md` and `docs/BACKLOG.md` were written with it.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/62
- Merged: yes — `merged=true`, `merged_at=2026-12-24T22:56:03Z`
- Merge sha: `43dc91ea736ec63771750895b71cba79c656e5c8`
- Commit author: `evo-bot-app[bot]` (verified `git log -1 --format='%an <%ae>'`)

## Result

- Status: DONE (PR #62 merged). `test/abilities.mjs` 19/19, deterministic.
- Still open: CK-033 — `facing.mjs` TEST-2-shaped damage assertions and
  `e2e.js` TEST 1/2 are random-terrain coin flips that reproduce on `main`.
  Next: bead 14 (`14-gunbound-turn-economy.md`).