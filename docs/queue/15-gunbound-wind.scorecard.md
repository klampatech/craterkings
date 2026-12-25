# Scorecard — Bead 15 — GunBound wind: integer force, direction, per-turn drift

Agent: pi / craterkings-agent lane. Branch `feat/ck-15-wind` (off
`origin/main` @ `43dc91e`, so bead 14's unmerged PR #63 stays separate).
Own server `:3811`; the live `:3702` and preview `:3703` were never touched.

## Decisions taken

1. **Rescale, do not retune.** `WIND_ACCEL` 7.5 → **2.7**; `25 × 2.7 = 67.5`
   `== 9 × 7.5`, so force 25 pushes exactly as hard as the old force 9 and
   every force in between is an integer. Profile ranges are the old 0–9 ranges
   × 25/9: `steady 6-17`, `strong 11-25`, `gusty 3-22`, `updraft 3-11`,
   `none 0`. Alternative (keeping 7.5 and widening the range) rejected — it
   would change the feel, which the bead forbids.
2. **The angle is fixed for the match; only the force drifts.** The original
   does not document the angle's behaviour across turns, so inventing a drifting
   angle would be unsanctioned. Recorded, per the brief's recommendation.
3. **`perSecond` stays 10** — the Turtle's 12 is a trait CK has no archetype
   for; adding it would invent a character property.
4. **A bare number is still a horizontal wind.** `windVec()` accepts both shapes,
   so every existing call site and test keeps working while the server sends
   `{force, angle}`; no consumer reads a bare number any more. Alternative
   (converting every call site) rejected as scope creep and risk.
5. **`updraft` keeps its 0.9 gravity factor** — pre-existing, and removing it
   would retune the world. The vertical component is now on top of it.
6. **CK-034 fixed: the bot's TDZ bug.** `Bot.fire()` read `action.shot` one
   line before `let action = null`, so every non-wild bot shot threw and fell
   back to a fixed weak `s1`. Bead 15's "the bot still hits" criterion cannot be
   met while that throws, so it is fixed here (`bestShot(..., 's1')`). This is a
   fix to the game, not to the test.

## Acceptance

- [x] The wind is an **integer force in 0–25** with an **angle**, and the gauge
      prints both.
      - Evidence: `node test/wind.mjs` → `✓ the wind is {force, angle} with
        integer fields — force 17, angle 180°`, `✓ the force is inside 0-25`,
        `✓ the client received {force, angle} — force 15, angle 0°`,
        `✓ the gauge prints the integer force and the angle: "Wind 15 @ 0°"`,
        `✓ an updraft wind prints "Wind 17 @ 90°"`.
- [x] `WIND_ACCEL` is rescaled so the **maximum push is unchanged**, and the
      arithmetic is recorded.
      - Evidence: `shared/sim.js` `WIND_ACCEL = 2.7`; `✓ force 25 @ 0° pushes
        67.5 px/s² — identical to the old 9 × 7.5`. Arithmetic: 25 × 2.7 = 67.5;
        9 × 7.5 = 67.5.
- [x] The wind contributes on **both axes** — a vertical wind lifts the shot and
      the `updraft` world is a real updraft.
      - Evidence: `✓ an upward wind flies the shot FURTHER (741 vs 705 px at the
        same aim)`, `✓ an upward wind lifts the arc HIGHER (apex y 423 vs 433;
        y is down)`, `✓ a horizontal wind changes the range too (725 vs 705)`.
        `WIND_PROFILES.updraft.dir = 'up'` → `rollWind()` sets angle 90.
- [x] `previewTrajectory()` uses the same vector wind as the server.
      - Evidence: `✓ the real boom lands exactly where the vector-wind preview
        says (745.3, 468.2)` — `stepProj()` and `previewTrajectory()` both call
        `windVec()`. (The preview is computed **before** `runAction`, which
        carves the ground.)
- [x] The force **drifts by ±1 every turn** on the cycle
      `[-1,0,+1,0,+1,0,-1,0]`, and it is **not** constant across a round.
      - Evidence: live practice match, 8 consecutive turns:
        `[15, 15, 16, 16, 17, 17, 16, 16]` (Δ `0 +1 0 +1 0 -1 0`) — the deltas
        follow the cycle from turn 1 and more than one value appears. The drift
        lives in `beginTurn()` (once per turn); the per-round reroll in
        `endRound()` is deleted.
- [x] Every consumer of the `wind` field (client, bot, preview, gauge) handles
      the new `{force, angle}` shape — nothing reads a bare number.
      - Evidence: `client/js/game.js` `drawWindArrow()` reads `.force`/`.angle`;
        `server/ai.js` passes `match.wind` straight into
        `previewTrajectory()`, which calls `windVec()`; `previewTrajectory()`
        and `stepProj()` both call `windVec()`; `broadcastState()` and the
        `shot`/`wind` messages carry the object. Verified live: the client
        received and rendered the object (checks above).
- [x] `test/wind.mjs` exists, covers all of the above, and **fails on
      `origin/main`**, with the real before/after output recorded.
      - Evidence: `test/wind.mjs`, 20 checks, ✅ 20/20 on 3/3 runs. On
        `origin/main` @ `43dc91e` (changes stashed, own server on `:3811`):
        `SyntaxError: The requested module '../shared/data.js' does not provide
        an export named 'WIND_DRIFT'` — the suite cannot even load, so all 20
        items fail before and pass after. Before-state of the behaviour:
        `rollWind()` returned a **signed float** (`Math.round(±mag*10)/10`,
        range 0–9) re-rolled in `endRound()` once per round; `stepProj()` applied
        it to `vx` only; `drawWindArrow()` printed `Wind ${|w|.toFixed(0)}` with
        a mirrored (not rotated) arrow.
- [x] The bot still hits its shots against the new vector wind.
      - Evidence: `✓ the bot still lands damage against the vector wind (86
        damage in 48 states)` — 3/3 runs. CK-034 fixed the TDZ throw that had
        been stopping every bot shot; `playthrough-ws` reports **0 bot errors**.
- [x] `node test/fuzz.js` ✅ · `gameplay-tests` ✅ · `interactions` ✅ ·
      `razor-blast` ✅ · `tells-dedupe` ✅.
      - Evidence: FUZZ PASSED 5184 checks · 64 checks · 105 checks · razor
        bounded (radius 480 cap) · TELL DEDUPE PASSED 34.
- [x] `perfect-shot` ✅ · `weapon-contract` ✅ · `smoke` ✅.
      - Evidence: `✅ PERFECT SHOTS OK — 24/24 landed damage`,
        `✅ WEAPON CONTRACT: 251/251 checks passed`,
        `SMOKE TEST PASSED ✓ (no page errors)`.
- [x] `playtest` ✅ (known flake aside; rerun and note it).
      - Evidence: 4 runs → `3 CHECK(S) FAILED`, `ALL PLAYTEST CHECKS PASSED`,
        `ALL PLAYTEST CHECKS PASSED`, `2 CHECK(S) FAILED`. The documented
        `siegeRocket ammo` / scripted-play flake (`AGENTS.md`); not chased, not
        weakened.
- [x] `facing` — known flake, rerun and note it.
      - Evidence: 3 runs → `❌`, `✅`, `❌` (1/3). The CK-033 random-terrain
        coin flip that reproduces on `main`.
- [x] `playthrough-ws` ✅ clean.
      - Evidence: `✅ WS PLAYTHROUGH CLEAN — no interaction bugs found`,
        `Unexpected server errors: 0`, `Turn stalls/wedges: 0`, 0 bot errors.
- [x] `e2e` TEST 1 and TEST 2 — failures shown to be the known flake over 3 runs.
      - Evidence: 3 runs of the `:3811` copy → TEST 1 `GAME OVER:
        winner=blue / blue / red` **3/3 pass**; TEST 2 `finished after 697-698
        player actions: winner=undefined` **3/3** — the documented action-cap
        flake (CK-033, reproduces on `main`). The copy was deleted after the run.
- [x] The branch is pushed, the PR opened with the bot identity, and **merged**.
      - Evidence: PR #64 https://github.com/klampatech/craterkings/pull/64;
        `git log -1 --format='%an <%ae'` → `evo-bot-app[bot]`; merge API
        `merged=true`; sha read back from the PR.
- [x] `HANDOFF.md` updated · scorecard filled in and committed.
- [x] **Every doc claim about the merge is true when written** — the sha below
      was read back after `merged=true`.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/64
- Merged: yes — `merged=true`, `merged_at=2026-12-25T00:50:16Z`
- Merge sha: `cbec0fa962fc3269acdf7caeb86813aa197329f7`
- Commit author: `evo-bot-app[bot]`

## Result

- Status: DONE, merged `cbec0fa`.
- Also landed: **CK-034** (the bot TDZ bug) — recorded in `docs/BACKLOG.md`.
- Still open: **CK-033** (`facing.mjs` TEST-2-shaped assertions and `e2e.js`
  TEST 2 are random-terrain coin flips that reproduce on `main`) and **bead 14**
  (PR #63, turn economy, `test/turn-economy.mjs` 9/17 — harness races).
- Next bead: 16 — GunBound weather.
