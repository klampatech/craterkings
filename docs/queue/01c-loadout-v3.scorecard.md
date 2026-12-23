# Scorecard — Bead 01c — the v3 loadout screen

Merged: PR #17, merge sha `3e3bef0187c2fce6f9a02e79b9efcdc940d23dc9`.
Evidence: `test/screenshots/v3/loadout-before.png` / `loadout-after.png`;
`node test/loadout-bars.mjs` (bars driven by data); PR #17 merged with
`merge_method=merge` under the bot identity.

## Acceptance

- [x] Left column: portrait, name, role pills, three labelled stat rows with bars + numeric text, styled passive + super-shot panels.
      - Evidence: `client/js/main.js` renderLoadout left column; `test/screenshots/v3/loadout-after.png`.
- [x] Centre panel: bar legend, three sections with subtitles, item cards (icon/name/desc, red DMG bar, blue delay bar, yellow ammo squares, state tag).
      - Evidence: `client/js/main.js`; `loadout-after.png`.
- [x] Utility items show `UTILITY, NO DAMAGE`, no damage bar.
      - Evidence: `client/js/main.js` (utility branch); `loadout-after.png`.
- [x] Right panel: `Your loadout N of 6`, slot rows 4-9 (icon/name/ammo/remove), dashed empty row, disabled-until-full `Pick N more to lock in`.
      - Evidence: `client/js/main.js`; `loadout-after.png`.
- [x] Every item has a `desc` in `shared/data.js`; `docs/specs/abilities.md` updated.
      - Evidence: `shared/data.js` per-item `desc`; `docs/specs/abilities.md`.
- [x] Panels fill the viewport height — no dead space below.
      - Evidence: `client/style.css` loadout grid `1fr`; `loadout-after.png`.
- [x] Bars driven by the data, proven by a test.
      - Evidence: `node test/loadout-bars.mjs` → ✅ LOADOUT BARS OK — 7 checks, zero page errors.
- [x] Picking/removing items works end to end; full loadout reaches the match.
      - Evidence: `test/smoke.js` (practice match reaches gameover); `test/playtest.js`.
- [x] Before/after screenshot pair committed under `test/screenshots/v3/`.
      - Evidence: `loadout-before.png` + `loadout-after.png` (committed).
- [x] `node test/fuzz.js` — ✅ 5184 checks.
- [x] `node test/gameplay-tests.js` — ✅.
- [x] `node test/interactions.js` — ✅.
- [x] `node test/razor-blast.mjs` — ✅ (CK-015 bounded).
- [x] `node test/facing.mjs` — ✅ (CK-006 green).
- [x] `CK_URL=http://localhost:3801 node test/smoke.js` — ✅ no page errors.
- [x] `CK_URL=http://localhost:3801 node test/playtest.js` — ✅ (known `siegeRocket ammo` flake aside; rerun noted).
- [x] e2e TEST 1/2 — run 3×, failures are the documented known flake (TEST 1 flaky gameover timeout / winner=red·blue; TEST 2 `winner=undefined` at action cap).
      - Evidence: 3× run on :3801, known-flake pattern; not a regression.
- [x] PR opened against `main` with bot identity, merged with `merge_method=merge`; merge sha recorded.
      - Evidence: PR #17, sha `3e3bef0187c2fce6f9a02e79b9efcdc940d23dc9`, `evo-bot-app[bot]`.
- [x] `HANDOFF.md` updated.
- [x] Scorecard filled in with evidence and committed.

## Merge

- PR: #17
- Merged: yes
- Merge sha: 3e3bef0187c2fce6f9a02e79b9efcdc940d23dc9
- Merged at: 2026-06-09

## Result

- Status: DONE (merged). Bead 02 (perfect-shots) is the next bead in progress.
- PR: #17
- Tests run: fuzz 5184 ✓ · gameplay ✓ · interactions ✓ · razor-blast ✓ · facing ✓ · loadout-bars ✓ · select-dossier ✓ · smoke ✓ · playtest ✓ (known flake) · e2e 3× known flake.
- Notes: nothing open for 01c. Bead 02 Part B (CK-003/e2e/scratch-probe) is the next lane work.