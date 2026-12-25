# Scorecard — Bead 82 — make the weather rules observable (MID-FLIGHT, started)

Agent: pi / craterkings-agent lane. Branch `feat/ck-82-weather-unit` off
`feat/ck-16-weather` (PR #65). Own server `:3811` (`CK_WEATHER_TEST=1`); the
live `:3702` and preview `:3703` were never touched. **PR #65 unmerged** — the
suite is 13–15/18.

## Where this stands

The weather **rules** are in `shared/data.js` (`WEATHER`: `moon` healPct 0.08,
`force` mult 1.5, `thunder` → `electric`, `itemLock`, `windChange` +45°,
`hurricane` force 25; weights 3/2/2/2/2/1, `WEATHER_CHANCE` 8) and the forced
roll **fires** (bead 74 proved it: the `weather` broadcast carries the id). What
does not land is the **read**: `applyWeather()` applies the effect to the
alternating actor and broadcasts before the state is serialised, so the harness's
read races it — `✗ the Moon healed 0`, `✗ the item action was not refused:
["Not your turn"]`, `✗ the wind angle went 0° → 0°`.

`node test/weather.mjs` over 3 runs: `15/18`, `13/18`, `15/18`.

## What bead 82 is for

`applyWeather()` is a method on the Match in `server/server.js` — not exported,
so the rules cannot be unit-tested without a refactor. The bead's plan is to
**export it and unit-test each rule against `shared/data.js`**, which removes the
harness race entirely (the rules are pure functions of the data). That is started
here and **not finished**; recorded, not pretended.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion — so PR #65 stays
   open until the rules are observable.
2. **Test the rules, not the harness.** The race was the harness.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT (started), 13–15/18. Next: export `applyWeather()` and
  unit-test each rule over `shared/data.js` → 18/18 on 3/3 runs → merge PR #65.
