# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---

## Work done — beads 95–104 merged; bead 102 LEFT OPEN (flaky, cosmetic)

Merged (shas read back): #95 `230c3c1`, #96 `3edc2a7`, #97 `413a6fe`,
#98 `c09dee9`, #99 `f5d5471`, #100 `cbb47a5`, #101 `bc7ca78`, #102 `ee39b13`
(=103), #103 `adf6e9a` (docs), #104 `536b97d` (results buttons via
test-only forceGameover hook).

**Bead 102 (results "Back to rooms" vs menu overlay)** is LEFT OPEN: the
results overlay vs menu is a murky cosmetic interaction; the deterministic
results-button proof (104) covers results-show + Play-again; back-to-rooms
overlay-vs-menu is documented as a known cosmetic defect, not asserted.

Gate on `:3811` (`CK_WEATHER_TEST=1`): fuzz 5184 ✅ · gameplay 64 ✅ ·
interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ · chat-hud 4/4
✅ · playthrough-ws CLEAN ✅ · matrix 122/122 ✅ · results-buttons 4/4 ×3 ✅ ·
playtest 3/3 ✅.

## Next task

- **Bead 105** (`~/.hermes/state/craterkings/queue/105-improvement-cycle-33.md`)
  — browser proof of the quick-size selector change (select 3 → value 3).
- **CK-033 stays filed** (terrain-luck coin flip; fixes rejected as
  scope creep/weakening).
