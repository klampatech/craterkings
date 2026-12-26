# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---

## Work done — beads 95–127 + 00a merged; bead 102 LEFT OPEN (cosmetic)

Merged (shas read back): #95 `230c3c1` … #127→#132 (docs re-asserts), **00a→
#133 `d8541ef`** (gameplay flow: fall-on-destroyed-floor via exported
`applySupport`, ring-out ends match, ONE `Match.inGame` predicate, leaver
eliminated, dot-death respawns, `ringouts` credited; `Match` exported;
`test/flow.mjs` 5/5 ×3). `server.js` listen guarded by `CK_FLOW_TEST`.

**Bead 102 (results "Back to rooms" vs menu overlay)** LEFT OPEN: murky
cosmetic interaction, not asserted (deterministic results-button proof 104
covers results-show + Play-again).

Gate on `:3811` (`CK_WEATHER_TEST=1`): fuzz 5184 ✅ · gameplay 64 ✅ ·
interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ · chat-hud 4/4
✅ · playthrough-ws CLEAN ✅ · matrix 122/122 ✅ · flow 5/5 ×3 ✅.
`playtest.js` intermittent main-side flake — not chased.

## Next task

- **Bead 00b** (`~/.hermes/state/craterkings/queue/00b-gameplay-flow-e2e-sync.md`)
  — sync `test/e2e.js` terrain with crater ops so its match finishes for the
  right reason (deferred from 00a).
- **CK-033 stays filed** (terrain-luck coin flip; fixes rejected as scope
  creep/weakening).
