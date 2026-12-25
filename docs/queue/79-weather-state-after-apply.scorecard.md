# Scorecard — Bead 79 — read the state after `applyWeather()` (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-16-weather` (PR #65). Own
server `:3811` with `CK_WEATHER_TEST=1`; the live `:3702` and preview `:3703`
were never touched. **PR #65 unmerged** — the suite is 15–16/18.

## What I changed

`states` buffers the `state` messages in order; `forceTurn(id)` arms
(`forceWeather`), advances one turn (`pass`) and reads the state the applying
turn serialises — the one carrying the effect — without advancing past it
(`applied()` returns the last buffered state). The duplicate `states`
declaration from the edit was fixed.

## What is not green

`node test/weather.mjs` over 3 runs: `15/18`, `15/18`, `16/18`. The per-turn
effects still do not land on the read:

```
✗ the Moon healed 0, expected 80 of 1000
✗ the item action was not refused: ["Not your turn"]
✗ the wind angle went 0° → 0°, expected +45°
```

The forced roll fires (bead 74) and the read follows the actor (bead 78), but the
effect is not in the serialised state: `applyWeather()` heals/sets the wind and
broadcasts `weather`, and the state built for that turn does not carry it — the
heal is applied to the actor's record after the state is built, or the wind is
rolled for the next turn.

**Not fixed here, recorded, not hidden.** PR #65 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The read follows the actor and the roll fires**; what remains is that the
   effect is not in the state the server serialises for it.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 15–16/18. Bead 80 is written as the continuation: read the
  effect from the state the server sends **after** `applyWeather()` — which means
  the effect must be applied before the state is serialised, or read off the
  `weather` broadcast plus the next state.
