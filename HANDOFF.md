# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---

## Work done — bead 90: the item bar ammo renders in the browser; PR #85 merged

**`test/item-bar-hud.mjs`** (solo BEACON room over the captured socket):
bar shows `Llobber ×4` at turn start; selecting it and releasing Space
(aim=ap) drops the meta to `×3` on the state echo; `Proximity Mine`
(aim=self) grows a USE button and three uses (each deploy ENDS the turn, so
the loop re-selects per use) exhaust it to `×0` → `out` class + disabled.
4/4 ×3; `test/screenshots/v90/02-out.png` looked at (`×0 +200` on the dimmed
button, "YOUR TURN — 20s").

Gate on `:3811` (`CK_WEATHER_TEST=1`): fuzz 5184 ✅ · gameplay 64 ✅ ·
interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ ·
weather-hud 15/15 ✅ · wind-hud 5/5 ✅ · timer-stamina 5/5 ✅ ·
playthrough-ws CLEAN ✅ · matrix 122/122 ✅ · item-bar 4/4 ×3 ✅.
`playtest.js` flake (documented intermittent main-side) — not chased.

Earlier in the session: beads 84–89 merged (#65 `912af35`, #77 `6468e3e`,
#78 `f57365e`, #79 `3c4bf1f`, #80 `10946c5`, #81 `f3aa1bd`, #82 `78f5eda`,
#83 `51c3bf9`, #84 `62c2b2a`); CK-035 resolved; weather/wind/timer+stamina
HUD browser-proofed.

## Next task

- **Bead 91** (`~/.hermes/state/craterkings/queue/91-improvement-cycle-19.md`)
  — browser proof of the turn-order timeline, round counter and the bot-turn
  banner in a practice room with one pinned bot.
- **CK-033 stays filed** (terrain-luck coin flip; fixes rejected as
  scope creep/weakening).