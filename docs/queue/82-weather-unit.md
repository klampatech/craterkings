# Bead 82 — make the weather rules observable: unit-test `applyWeather()`, green PR #65

**Goal:** PR #65 (bead 16, weather) is parked at 15–16/18 because its per-turn
effects are not observable through the WS harness — `applyWeather()` broadcasts
`weather` *before* the state is serialised and the effect lands on the
alternating actor, so the read races it (beads 71–79 record exactly this). The
weather **rules** live in `shared/data.js` (`WEATHER`: `moon` healPct 0.08,
`force` mult 1.5, `thunder` → `electric`, `itemLock`, `windChange` +45°,
`hurricane` force 25; weights 3/2/2/2/2/1, `WEATHER_CHANCE` 8). **Make the rules
observable by unit-testing them, reach 18/18 on 3/3 runs, then merge PR #65.** Do
not weaken an assertion; do not invent a feature.

## How

The application of a weather is `applyWeather()` in `server/server.js`. Export it
from the match module (a legitimate refactor — it is the function under test, not
a test-only hook) and unit-test each rule against `shared/data.js`:
- `moon` heals `round(hpMax * 0.08)`;
- `force` multiplies a boom's damage by `mult` (×1.5);
- `thunder` sets `type = 'electric'`, which `armorMult()` applies;
- `itemLock` refuses item actions;
- `windChange` shifts the angle +45°; `hurricane` sets force 25.

That removes the harness race entirely — the rules are pure functions of the data,
so they can be tested without a turn cycle.

## Acceptance criteria

- [ ] `node test/weather.mjs` → **18/18 on 3/3 consecutive runs**, identical
      output; no assertion weakened.
- [ ] `node test/fuzz.js` ✅ · `gameplay-tests` ✅ · `interactions` ✅ ·
      `razor-blast` ✅ · `tells-dedupe` ✅ · `abilities` ✅ ·
      `weapon-contract` ✅ · `perfect-shot` ✅ · `smoke` ✅ ·
      `playthrough-ws` ✅ · `playtest` ✅ · `playtest-matrix` ✅ 122/122.
- [ ] PR #65 is merged **only after every suite has passed**; the merge sha goes
      in the scorecard, **written after the merge and read back**.
- [ ] `HANDOFF.md` updated; the next bead written into the queue.

## Decisions taken

- **Test the rules, not the harness.** The race was the harness.
- **Green before merged.**
