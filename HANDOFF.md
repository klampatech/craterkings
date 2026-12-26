# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---

## Work done — beads 95–127 + 00a–00e merged; bead 102 LEFT OPEN (cosmetic)

Merged (shas read back): #95 `230c3c1` … #127→#132 (docs re-asserts),
**00a→#133 `d8541ef`** (gameplay flow: fall-on-destroyed-floor via exported
`applySupport`, ring-out ends match, ONE `Match.inGame` predicate, leaver
eliminated, dot-death respawns, `ringouts` credited; `Match` exported;
`test/flow.mjs` 5/5 ×3), **00b→#135 `8109bb1`** (e2e applies crater ops; e2e
remains the documented known-flaky suite — not chased), **00c→#136 `2d55dd9`**
(docs; loadout re-assert 4/4 ×3), **00d→#137 `a9a12da`** (docs; select
lock-in re-assert 3/3 ×3), **00e→#138** (docs; settings-save re-assert 3/3
×3). `server.js` listen guarded by `CK_FLOW_TEST`.

**Bead 102 (results "Back to rooms" vs menu overlay)** LEFT OPEN: murky
cosmetic interaction, not asserted (deterministic results-button proof 104
covers results-show + Play-again).

Gate on `:3811` (`CK_WEATHER_TEST=1`): fuzz 5184 ✅ · gameplay 64 ✅ ·
interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ · chat-hud 4/4
✅ · playthrough-ws CLEAN ✅ · matrix 122/122 ✅ · flow 5/5 ×3 ✅ ·
settings-save 3/3 ×3 ✅ · select-highlight 3/3 ×3 ✅ · loadout-ui 4/4 ×3 ✅.
`playtest.js` + `e2e.js` intermittent main-side flake — not chased.

## Next task

- **Bead 00f** (`~/.hermes/state/craterkings/queue/00f-improvement-cycle.md`)
  — re-assert the quick-size selector change (select 3 → value 3).
- **CK-033 stays filed** (terrain-luck coin flip; fixes rejected as scope
  creep/weakening).
