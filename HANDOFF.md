# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---

## Work done — beads 95–125 merged; bead 102 LEFT OPEN (cosmetic)

Merged (shas read back): #95 `230c3c1`, #96 `3edc2a7`, #97 `413a6fe`,
#98 `c09dee9`, #99 `f5d5471`, #100 `cbb47a5`, #101 `bc7ca78`, #102 `ee39b13`
(=103), #103 `adf6e9a`, #104 `536b97d` (results buttons), #105→#106
`2f86044` (quick-size), #106→#108 `7400233` (settings), #107→#110 `c53fa1e`
(quick-mode), #108→#112 `a729dfd`, #109→#113 `0babe53` (select highlight),
#110→#115 `9b1e32d`, #111→#116 `5ebf4e6` (settings save), #112→#118
`51cd0b3`, #113→#119 `682ccc3`, #114→#120 `9b98209`, #115→#121 `9ec6f80`,
#116→#122 `e0d2279`, #117→#123 `c66954f`, #118→#124 `a1e59ae`, #119→#125
`3676e6b`, #120→#126 `77f9e72`, #121→#127 `d69b76c`, #122→#128 `045ae86`,
#123→#129 `f75bcea`, #124→#130 `9f9a6e0`, #125→#131 (docs re-assert
quick-mode).

**Bead 102 (results "Back to rooms" vs menu overlay)** LEFT OPEN: murky
cosmetic interaction, not asserted (deterministic results-button proof 104
covers results-show + Play-again).

Gate on `:3811` (`CK_WEATHER_TEST=1`): fuzz 5184 ✅ · gameplay 64 ✅ ·
interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ · chat-hud 4/4
✅ · playthrough-ws CLEAN ✅ · matrix 122/122 ✅ · quick-mode 3/3 ×3 ✅.
`playtest.js` intermittent main-side flake — not chased.

## Next task

- **Bead 00a FIRST — the gameplay flow (Kyle's bug).** Kyle, 2026-12-26:
  "I destroyed the floor below an enemy, it fell, counted as a ring out, and
  the game got stuck with me as the only player." The match must be able to
  END. Measured defects are in the bead: a standing player does not fall when
  the ground under them is destroyed; a crater pit catches you instead of
  ringing you out; the win check and the respawn bookkeeping use two
  different definitions of "still in the game"; `ringouts` is never
  incremented; burn/poison kills leave `alive: true`.
- **The flow was never tested.** `test/e2e.js` builds its terrain once and
  never applies the crater ops, so every shot misses and nobody dies — its
  "match did not finish" failure is the BLIND HARNESS, not the game. The
  evidence harness is committed: `test/repro/flow-harness.mjs` (terrain-syncing
  WS match — it ends correctly) and `test/repro/fall-check.mjs` (the sim-level
  fall measurement). Build `test/flow.mjs` on top of them.
- **Then 00b (item icons) and 00c (character models)** — Kyle's art asks.
- **Beads 14 and 16 ARE MERGED** — PR #63 (turn economy) and PR #65 (weather)
  are both `merged=true` and on `main` (verified 2026-12-26: the open-PR list
  is empty and `main` contains the merge commit `912af35`). An earlier reading
  of this file said they were unmerged; that was stale. **Do not redo them.**
  The remaining real gaps are bead 00a (the flow) and 00b/00c (the art).
- **CK-033 open**: `facing.mjs` and `e2e.js` TEST 2 are random-terrain coin
  flips that reproduce on `main`.
- **Do NOT create another improvement-cycle bead.** The chain was closed at
  bead 21 and REOPENED: beads 81 and 86-126 are cycles 13-48, merged as docs
  and screenshot churn. A cycle bead is only legal when the queue is empty,
  and 00a/00b/00c are in the queue.
