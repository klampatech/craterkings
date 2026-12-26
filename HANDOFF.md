# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---

## Work done — bead 88: the wind gauge renders in the browser; PR #81 merged

**`test/wind-hud.mjs`** (solo BEACON room, puppeteer): the readout prints
`Wind <force> @ <angle>°` (`Wind calm` under 1), the arrow rotates
`-angle` with a force-scaled arrowhead, six consecutive turns each move force
one `WIND_DRIFT` step with the readout/arrow following, and **Hurricane**
sets force 25 on the state with the next turn's drift stepping from 25.
Wind messages are captured at the **socket** level (every `beginTurn`
broadcasts one, starting with the constructor's #1) — the first attempt
wrapped `game.handle`, which raced beginTurn #1 and gave an off-by-one drift
index. 5/5 ×3 runs; `test/screenshots/v88/02-hurricane.png` looked at:
`Wind 25 @ 90° / 🌀 Hurricane` on "YOUR TURN — 20s".

Gate on `:3811` (`CK_WEATHER_TEST=1`): fuzz 5184 ✅ · gameplay 64 ✅ ·
interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ ·
playthrough-ws CLEAN ✅ · matrix 122/122 ✅ · weather 33/33 ✅ ·
weather-hud 15/15 ✅ · wind-hud 5/5 ×3 ✅. `playtest.js` flake (documented
main-side) — not chased.

Earlier in the session: beads 84–87 merged (#65 `912af35`, #77 `6468e3e`,
#78 `f57365e`, #79 `3c4bf1f`, #80 `10946c5`); CK-035 resolved as
correct-as-designed; weather HUD browser-proofed.

## Next task

- **Bead 89** (`~/.hermes/state/craterkings/queue/89-improvement-cycle-17.md`)
  — browser proof of the turn timer (`#timerBox` countdown, `urgent` ≤5) and
  the stamina gauge (`#staminaFill` spend/refill).
- **CK-033 stays filed** (terrain-luck coin flip; fixes rejected as
  scope creep/weakening).