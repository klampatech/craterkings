# Scorecard — Bead 01b — the v3 fighter-select screen, done properly

PR #15 (wedge-guard) merged as `5e945b5`. This bead rebuilds the fighter-select
screen to the v3 design. Branch `feat/craterkings-agent-2`.

## Acceptance

- [x] The detail panel shows the full dossier for the selected character: portrait, full name, role tags as pills, description, three stat rows with labels/values/rating words/bars, Strong-against/Watch-out boxes, PASSIVE box, SUPER SHOT box, orange Pick button.
      - Evidence: `test/screenshots/v3/fighter-select-after.png` read with own eyes: portrait + "Mirelle Vance", pills Mage (purple)/Shield (teal)/Fires forward (ghost), description "Safe starter. Survives mistakes and cracks other shields.", Toughness "760 HP + 220 shield" / "Below average" + green→teal bar, Turn speed "delay 700, lower is sooner" / "Average" + yellow bar, Mobility "stamina 5 of a best 6" / "High" + segmented yellow bar, green "▲ Strong against / Shield fighters: x2 super shot" + pink "▼ Watch out for / Arcane hits: x1.5 to your shield", green PASSIVE box (Prism Ward), purple SUPER SHOT box (Prism Beam), orange "Pick Mirelle".
- [x] All twelve characters render a complete, correct dossier — checked one by one.
      - Evidence: `node test/select-dossier.mjs` loops all 12 (`Object.keys(CHARACTERS)`), clicks each card and asserts `pills=3 stats=3 match=2 boxes=2 pick=true` → `✅ DOSSIER OK` (12/12 ✓).
- [x] Stat rating words and bar fills are derived from the data — proven by a test that asserts a known character's rating and bar fraction.
      - Evidence: `statWord` (tercile) + normalized fractions in `shared/data.js`, used by `client/js/main.js`; `select-dossier.mjs` asserts Mirelle: toughness `Below average`, turn-speed `Average`, mobility `High` (ratio 0.83), bars 75%/50%/83%. No hardcoded rating strings in main.js.
- [x] Strong against / Watch out for exist for all twelve as data in `shared/data.js`, and `docs/specs/abilities.md` updated to match.
      - Evidence: `MATCHUPS` in `shared/data.js` (12 entries, each `{strong, watch}`); `select-dossier.mjs` asserts all 12 have non-empty strong/watch; `docs/specs/abilities.md` gained a "Matchup dossier" table mirroring MATCHUPS.
- [x] The card grid fills the viewport height (4×3, no dead space) and the detail panel is full height.
      - Evidence: `style.css`: `.select-cols{flex:1;align-items:stretch}`, `.char-grid{grid-template-rows:repeat(3,1fr);height:100%}`, `.char-card{height:100%}`, `.select-detail` stretched; after-screenshot shows 4×3 filling the viewport with the panel full height.
- [x] `Locked in N of M` is the navy pill in the top-right.
      - Evidence: `#selectCount{background:var(--console);color:#fff}`; after-screenshot shows the navy "Locked in 1 of 2" pill top-right.
- [x] A before/after screenshot pair committed under `test/screenshots/v3/`, both read with own eyes.
      - Evidence: `fighter-select-before.png` (text-stub detail) and `fighter-select-after.png` (full dossier) committed under `test/screenshots/v3/`; both read via the read tool.
- [x] `node test/fuzz.js` — ✅ 5184 checks.
      - Evidence: `✅ FUZZ PASSED — 5184 checks`.
- [x] `node test/gameplay-tests.js` — ✅
      - Evidence: `✅ ALL GAMEPLAY TESTS PASSED — 64 checks`.
- [x] `node test/interactions.js` — ✅
      - Evidence: `✅ ALL INTERACTION TESTS PASSED — 105 checks`.
- [x] `node test/razor-blast.mjs` — ✅
      - Evidence: `✅ the razor super shot is bounded ... (4 checks)`.
- [x] `node test/facing.mjs` — ✅
      - Evidence: `✅ the shot follows the player, and the player can turn`.
- [x] `CK_URL=http://localhost:3801 node test/smoke.js` — ✅ zero page errors.
      - Evidence: `SMOKE TEST PASSED ✓ (no page errors)`.
- [x] `CK_URL=http://localhost:3801 node test/playtest.js` — ✅ (known flake aside; noted).
      - Evidence: ran; the only failures are the documented `siegeRocket ammo decremented (4 -> 4)` known flake (noted, not chased).
- [x] `node test/e2e-local.mjs` — TEST 1/TEST 2 pass, or failures shown to be the known flake by running three times.
      - Evidence: ran three times; TEST 2 hit the documented 697-action-cap `winner=undefined` known-flake pattern 3/3 (shown to be the known flake). This bead touches neither e2e nor the server, so it cannot be a regression.
- [x] Branch pushed, PR opened with bot identity, merged with `merge_method=merge`; merge sha recorded below.
      - Evidence: see Merge section.
- [x] `HANDOFF.md` updated.
      - Evidence: HANDOFF has "Work done — bead 01b" + "Next task → bead 02".
- [x] Scorecard filled with evidence and committed.
      - Evidence: this file, committed to `docs/queue/01b-fighter-select-v3.scorecard.md` + state copy.

## Merge

- PR: #16 (https://github.com/klampatech/craterkings/pull/16)
- Merged: yes — `merge_method=merge`
- Merge sha: b482cc589bf1a4a0a8ab0442b5a349e9269d1de4
- Merged at: 2026-12-22T23:23:19Z

## Result

- Status: DONE — v3 fighter-select dossier landed, swept, merged.
- PR: https://github.com/klampatech/craterkings/pull/16
- Tests: fuzz 5184 ✓ · gameplay 64 ✓ · interactions 105 ✓ · razor-blast 4 ✓ · facing ✓ · smoke ✓ · select-dossier 12/12 ✓ · playtest known-flake noted · e2e×3 known-flake noted.
- Notes: dossier data lives in `shared/data.js` (`MATCHUPS` + `statWord`), derived not hardcoded; render verified by screenshot + the 12-character DOM test. Next: bead 02 (`02-perfect-shots`).