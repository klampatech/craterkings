# HANDOFF.md — session handoff for Crater Kings

> Rule: every agent session that changes anything ends by updating this file —
> **Work done** and **Next task**. See `AGENTS.md` protocol step 5.

---

## Work done — bead 87: the weather HUD renders in the browser; PR #79 merged

**The browser render was broken**: `client/js/game.js` has `case 'weather'`,
but `'weather'` was missing from `MATCH_MSGS` in `main.js` — `game.handle()`
never saw the message, so `#weatherLabel` never updated and Item Lock never
greyed the bar client-side. The wire rules were asserted (`weather.mjs`), the
render was not. **One-word routing fix** (`'weather'` joins `MATCH_MSGS`) +
**`test/weather-hud.mjs`**: solo BEACON room over the client's own socket
(WebSocket captured via `evaluateOnNewDocument`), each event forced with the
`forceWeather` hook and read on the actor's own turn.

**Proof, 15/15 ×3 runs**: label per id (`🌕 Moon`, `🌀 Wind Change`,
`🌪 Hurricane`, `⚡ Thunder`, `☀ Force Beam`, `🔒 Item Lock`) + `.on`;
no-weather → `No weather`, `.on` off, items enabled; **Item Lock → all 3 item
buttons DISABLED while shots stay enabled** (the lock, not a lost turn).
Screenshots looked at with own vision (`test/screenshots/v87/`).

Gate on `:3811` (`CK_WEATHER_TEST=1`): fuzz 5184 ✅ · gameplay 64 ✅ ·
interactions 105 ✅ · razor ✅ · tells-dedupe 34 ✅ · abilities 19/19 ✅ ·
weapon-contract 251/251 ✅ · perfect-shot 24/24 ✅ · smoke ✅ ·
playthrough-ws CLEAN ✅ · matrix 122/122 ✅ · weather 33/33 ✅ · hud 15/15 ×3 ✅.
`playtest.js` flake (documented main-side) — not chased.

Earlier in the session: beads 84–86 merged (#65 `912af35`, #77 `6468e3e`,
#78 `f57365e`); CK-035 resolved as correct-as-designed.

## Next task

- **Bead 88** (`~/.hermes/state/craterkings/queue/88-improvement-cycle-16.md`)
  — browser proof of the wind gauge: `Wind <f> @ <a>°` readout, arrow
  rotation to the vector, per-turn `WIND_DRIFT` step; screenshot + eyes.
- **CK-033 stays filed** (terrain-luck coin flip; fixes rejected as
  scope creep/weakening).