# Scorecard — Bead 72 — run with `CK_WEATHER_TEST=1`, tie the roll to its turn (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-16-weather` (PR #65). Own
server `:3811` started with `CK_WEATHER_TEST=1`; the live `:3702` and preview
`:3703` were never touched. **PR #65 unmerged** — the suite is 13–15/18.

## What I changed

`forceTurn(id)` now arms **and advances**: `forceWeather` sets the *next* turn's
weather, and the held turn only advances when we act, so it sends
`forceWeather`, then `pass`, and reads the `state` that turn's `beginTurn()`
sent — the one carrying the armed weather.

## What is not green

`node test/weather.mjs` over 3 runs: `15/18`, `15/18`, `13/18`. The per-turn
effects still do not land on the state being read:

```
✗ the Moon healed 0, expected 80 of 1000
✗ the item action was not refused: []
✗ the wind angle went 0° → 0°, expected +45°
✗ Hurricane set the force to 11
```

The hook is enabled and the roll is armed, but the state that carries it is not
the one read — the turn that applies `pendingWeather` is the one *after* the
`pass`, and the read races it.

**Not fixed here, recorded, not hidden.** PR #65 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The precondition is met** (`CK_WEATHER_TEST=1`, asserted by the hook being
   live) and the roll is armed — what remains is reading the *right* state.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 13–15/18. Bead 73 is written as the continuation: read the
  state the turn that applied the weather sends, with the turn held until it does.
