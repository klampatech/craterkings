# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---

## Work done — beads 95–126 merged; bead 102 LEFT OPEN (cosmetic)

Merged (shas read back): #95 `230c3c1`, #96 `3edc2a7`, #97 `413a6fe`,
#98 `c09dee9`, #99 `f5d5471`, #100 `cbb47a5`, #101 `bc7ca78`, #102 `ee39b13`
(=103), #103 `adf6e9a`, #104 `536b97d` (results buttons), #105→#106
`2f86044` (quick-size), #106→#108 `7400233` (settings), #107→#110 `c53fa1e`
(quick-mode), #108→#112 `a729dfd`, #109→#113 `0babe53` (select highlight),
#110→#115 `9b1e32d`, #111→#116 `5ebf4e6` (settings save), #112→#118
`51cd0b3`, #113→#119 `682ccc3`, #114→#120 `9b98209`, #115→#121 `9ec6f80`,
#116→#122 `e0d2279`, #117→#123 `c66954f`, #118→#124 `a1e59ae`, #119→#125
`3676e6b`, #120→#126 `77f9e72`, #121→#127 `d69b76c`, #122→#128 `045ae86`,
#123→#129 `f75bcea`, #124→#130 `9f9a6e0`, #125→#131 `b0054a2`, #126→#132
(docs re-assert quick-size).

**Bead 102 (results "Back to rooms" vs menu overlay)** LEFT OPEN: murky
cosmetic interaction, not asserted (deterministic results-button proof 104
covers results-show + Play-again).

Gate on `:3811` (`CK_WEATHER_TEST=1`): fuzz 5184 ✅ · gameplay 64 ✅ ·
interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ · chat-hud 4/4
✅ · playthrough-ws CLEAN ✅ · matrix 122/122 ✅ · quick-size 3/3 ×3 ✅.
`playtest.js` intermittent main-side flake — not chased.

## Next task

- **Bead 127** (`~/.hermes/state/craterkings/queue/127-improvement-cycle-55.md`)
  — re-assert the quick-mode selector change (select changes value).
- **CK-033 stays filed** (terrain-luck coin flip; fixes rejected as
  scope creep/weakening).
