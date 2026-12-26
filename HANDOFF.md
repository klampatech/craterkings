# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---

## Work done — bead 89: the HUD redraws on `yourTurn`; timer + stamina browser-proofed; PR #83 merged

**Client fix**: `client/js/game.js` `onYourTurn` now calls
`this.updateHUD()` — the stamina bar and timer box only redrew on `state`
echoes, which are broadcast *before* `yourTurn` resets `moveUsed`, so across
a turn flip the bar kept the previous turn's spend. **`test/timer-stamina-hud.mjs`**
(solo BEACON room, `turnTime: 10`): `#timerBox` counts down one per second,
`urgent` tracks ≤5, one step (key A) drops the bar to 75 % (marlo stamina 4),
next turn refills to 100 %. 5/5 ×3; screenshots looked at (red `5` urgent
badge; 75 % bar on "YOUR TURN — 5s").

Gate on `:3811` (`CK_WEATHER_TEST=1`): fuzz 5184 ✅ · gameplay 64 ✅ ·
interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ ·
weather-hud 15/15 ✅ · wind-hud 5/5 ✅ · playthrough-ws CLEAN ✅ ·
matrix 122/122 ✅ · timer-stamina 5/5 ×3 ✅. `playtest.js` flake
(documentated intermittent main-side) — not chased.

Earlier in the session: beads 84–88 merged (#65 `912af35`, #77 `6468e3e`,
#78 `f57365e`, #79 `3c4bf1f`, #80 `10946c5`, #81 `f3aa1bd`, #82 `78f5eda`);
CK-035 resolved; weather/wind HUD browser-proofed.

## Next task

- **Bead 90** (`~/.hermes/state/craterkings/queue/90-improvement-cycle-18.md`)
  — browser proof of the item bar: select/use drops the `×<ammo>` meta by one
  on the state echo; 0-ammo reads `out` + disabled.
- **CK-033 stays filed** (terrain-luck coin flip; fixes rejected as
  scope creep/weakening).