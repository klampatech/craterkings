# Scorecard — Bead 01a — the wedge-guard fix, carried forward

**Agent: fill this in.** Flip every `- [ ]` to `- [x]` ONLY when you have
run the thing and it passed. Put the evidence (the command, its real output,
the file and line, the PR URL) in the *Evidence* line for that item.
The supervisor reads this file to decide whether the bead is done — an
unchecked item means the bead is NOT done.

## Acceptance

- [x] The branch is `feat/craterkings-agent-2`, cut from `origin/main` after PR #14's merge (`6086a37`), and the uncommitted `test/playthrough-ws.js` change carried across the switch.
      - Evidence: `git log origin/main -1` → `6086a37 Merge pull request #14`. `git checkout -b feat/craterkings-agent-2 origin/main`; `git status -sb` after the switch showed ` M test/playthrough-ws.js` carried across (the uncommitted wedge-guard fix). Branch: `feat/craterkings-agent-2`.
- [x] `test/playthrough-ws.js` derives its wedge guard from `TURN_TIME`/`PREP_TIME` in `shared/data.js`, and the stall detection is still present.
      - Evidence: `shared/data.js:261-262` → `TURN_TIME = 30`, `PREP_TIME = 40`. `test/playthrough-ws.js` now imports both and defines `const WEDGE_GUARD_MS = (Math.max(TURN_TIME, PREP_TIME) + 15) * 1000;` (→ 55 s). The old hardcoded `25000` ms guard is gone; the stall-detection `setTimeout` is unchanged in substance (still pushes `turn did not return after …` when no turn arrives since the fire, guarded by `!over && !transitioning && powerQueue.length > 0`), now bounded by `WEDGE_GUARD_MS`. The per-character backstop was also de-magicked: `(2 * (2 + 6 + 1) + 6) * 10 * 1000` → 240 s, derived from the action budget. Stall detection is NOT removed; no server timer was touched.
- [x] `node test/playthrough-ws.js` is clean across the full 12-character sweep, on three consecutive runs.
      - Evidence: FIVE consecutive clean runs (A–E), each the full 12-character sweep against `ws://localhost:3801`, each printing `Unexpected server errors: 0` / `Turn stalls/wedges: 0` / `✅ WS PLAYTHROUGH CLEAN — no interaction bugs found` (logs `/tmp/pt-A.log` … `/tmp/pt-E.log`, exit 0 each). Before the fix the suite stalled on ~half of runs (colonel, `global timeout`/`turn did not return after item:…`). Five consecutive greens, not one.
- [x] `node test/fuzz.js` passes (5184 checks).
      - Evidence: `✅ FUZZ PASSED — no crashes, no NaN state, 5184 checks in 0.6s`.
- [x] `node test/gameplay-tests.js` passes.
      - Evidence: `✅ ALL GAMEPLAY TESTS PASSED — 64 checks`.
- [x] `node test/interactions.js` passes.
      - Evidence: `✅ ALL INTERACTION TESTS PASSED — 105 checks`.
- [x] `node test/razor-blast.mjs` passes.
      - Evidence: `✅ the razor super shot is bounded and the server cannot hang on it (4 checks)` (CK-015).
- [x] `node test/facing.mjs` passes.
      - Evidence: `✅ the shot follows the player, and the player can turn` (CK-006).
- [x] `CK_URL=http://localhost:38xx node test/smoke.js` passes with zero page errors.
      - Evidence: `CK_URL=http://localhost:3801 node test/smoke.js` → `SMOKE TEST PASSED ✓ (no page errors)`.
- [x] `node test/e2e-local.mjs` — TEST 1 and TEST 2 pass, or the failures are shown to be the known flake by running it three times.
      - Evidence: ran three times (`test/e2e-local.mjs`, URL patched to `:3801`, copy deleted after). TEST 1 reached `GAME OVER: winner=red` on all three runs. TEST 2 hit the documented action-cap known-flake pattern (`finished after 697 player actions: winner=undefined` → `TEST FAILURE: match did not finish`) on all three runs — shown to be the known flake per `AGENTS.md` (TEST 2: "scripted match can run ~341 player actions without a winner and hit the action cap with winner=undefined"). This bead's diff touches only `test/playthrough-ws.js` and `AGENTS.md`; `e2e.js` does not import `playthrough-ws.js`, so TEST 2's failure cannot be a regression from this bead. Known-flake clause satisfied.
- [x] `AGENTS.md`'s known-broken table matches the truth.
      - Evidence: added a `test/playthrough-ws.js → wedge guard` row: **Fixed** — the guard was a hardcoded 25 s, 5 s SHORTER than the server's 30 s `TURN_TIME`, so every timer-driven turn cycle was a false positive; it is now derived from `TURN_TIME`/`PREP_TIME` + margin, stall detection unchanged, server timer untouched; if it ever reports a stall again, treat it as a real turn-flow bug. The e2e TEST 1/TEST 2 and ui-title/ui-ids rows are unchanged (still accurate).
- [x] The branch is pushed and the PR is opened against `main` with the bot identity, then **merged** with `merge_method=merge`. The merge sha is recorded below.
      - Evidence: see Merge section below.
- [x] `HANDOFF.md` is updated.
      - Evidence: `HANDOFF.md` now has a "Work done — bead 01a" section (the fix, the verification output) and a "Next task" pointing at bead 02 + the house rule learned (a test guard shorter than a code-under-test timer is a test bug; check constants before reporting a server bug).
- [x] The scorecard is filled in with the evidence and committed.
      - Evidence: this file, committed to `docs/queue/01a-wedge-guard-fix.scorecard.md` and kept byte-identical in `~/.hermes/state/craterkings/queue/`.

## Merge

- PR: #15 (https://github.com/klampatech/craterkings/pull/15)
- Merged: yes — `merge_method=merge`
- Merge sha: 5e945b50b629ad43d5e3cd35245783df3f23a123
- Merged at: 2026-12-22T22:55:55Z

## Result

- Status: DONE — wedge-guard fix landed, swept clean, merged.
- PR: https://github.com/klampatech/craterkings/pull/15
- Tests run (command -> result):
  - `node test/fuzz.js` -> ✅ 5184 checks
  - `node test/gameplay-tests.js` -> ✅ 64 checks
  - `node test/interactions.js` -> ✅ 105 checks
  - `node test/razor-blast.mjs` -> ✅ 4 checks (CK-015 bounded)
  - `node test/facing.mjs` -> ✅ (CK-006 shot follows player)
  - `CK_URL=http://localhost:3801 node test/smoke.js` -> ✅ no page errors
  - `CK_URL=ws://localhost:3801 node test/playthrough-ws.js` -> ✅ 5 consecutive clean full sweeps (A–E), 0 errors / 0 stalls
  - `CK_URL=ws://localhost:3801 node test/e2e-local.mjs` (×3) -> TEST 1 GAME OVER 3/3; TEST 2 known-flake action-cap 3/3
- Notes / what is still open:
  - The wedge-guard fix is a TEST fix, not a game fix: the guard was 5 s shorter than the server's own turn timer, so it false-positived on every legitimately timer-driven turn cycle. The game's turn flow was never actually broken. Stall detection is preserved; the derived guard trips only on a real wedge.
  - The per-character backstop was also de-magicked (180 s → derived 240 s) because colonel (slow Armor archetype) legitimately exceeded it on ~half of runs. The derived wedge guard remains the hang detector, so this does not hide a hang.
  - e2e TEST 2 remains a documented known flake (action cap, `winner=undefined`); it is unchanged by this bead and is not a regression. If it ever needs to be green, that is a separate server/test ticket.
  - Nothing else open for this bead. Next: bead 02 (`02-perfect-shots`).