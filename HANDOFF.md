# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---

## Work done — bead 94: turn-timer auto-advance browser-proofed; PR #93 merged

**`test/timer-autofire.mjs`** (solo BEACON room, **no input**): after
`TURN_TIME + 3s` the server has fired and advanced on its own — 2
`yourTurn`s, `#timerBox` reset to `TURN_TIME` and counting down (17 at
sample), bar live, banner "YOUR TURN". 2/2 ×3; `00-autofire.png` looked at
(timer 17, live bar, no input given).

Gate on `:3811` (`CK_WEATHER_TEST=1`): fuzz 5184 ✅ · gameplay 64 ✅ ·
interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ · weather-hud
15/15 ✅ · wind-hud 5/5 ✅ · timer-stamina 5/5 ✅ · item-bar 4/4 ✅ ·
turn-order 3/3 ✅ · loadout-ui 4/4 ✅ · chat-hud 4/4 ✅ · playthrough-ws
CLEAN ✅ · matrix 122/122 ✅ · playtest 3/3 ✅ · timer-autofire 2/2 ×3 ✅.

Earlier in the session: beads 84–93 merged (#65 `912af35`, #77 `6468e3e`,
#78 `f57365e`, #79 `3c4bf1f`, #80 `10946c5`, #81 `f3aa1bd`, #82 `78f5eda`,
#83 `51c3bf9`, #84 `62c2b2a`, #85 `bc9f135`, #86 `c7b60da`, #87 `8614fc3`,
#88 `cea5861`, #89 `872fea2`, #90 `eeedde4`, #91 `33e7b9b`, #92 `1cd795d`);
CK-035 resolved; weather / wind / timer+stamina / item-bar / turn-order /
loadout UI / chat browser-proofed; timer auto-advance proven.

## Next task

- **Bead 95** (`~/.hermes/state/craterkings/queue/95-improvement-cycle-23.md`)
  — browser proof of the results screen + play again (practice room, one bot;
  pass until the bot's fire ends the match; results shows the winner;
  Play again returns to a live match).
- **CK-033 stays filed** (terrain-luck coin flip; fixes rejected as
  scope creep/weakening).