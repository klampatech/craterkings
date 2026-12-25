# Scorecard — Bead 73 — read the state the applying turn sends (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-16-weather` (PR #65). Own
server `:3811` with `CK_WEATHER_TEST=1`; the live `:3702` and preview `:3703`
were never touched. **PR #65 unmerged** — the suite is 13–15/18.

## What I changed

`forceTurn(id)` arms (`forceWeather`), advances (`pass`) and then lets the
applying turn's own `state` land (`states` buffers them; `forceTurn` waits for
the counter and settles 150 ms), so the read comes from the turn that applied
the armed weather.

## What is not green

`node test/weather.mjs` over 3 runs: `15/18`, `13/18`, `13/18`. The per-turn
effects still do not land:

```
✗ the Moon healed 0, expected 80 of 1000
✗ the item action was not refused: []
✗ the wind angle went 0° → 0°, expected +45°
✗ Hurricane set the force to 11
```

The hook is live, the roll is armed and the turn is advanced — but the state
carrying the effect is not the one read. `beginTurn()` applies
`pendingWeather` **and clears it**, so a second `beginTurn()` (which the
auto-pass/advance produces) rolls again and overwrites it; the read lands on the
turn after.

**Not fixed here, recorded, not hidden.** PR #65 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **Do not add a server hook** to make it pass — the lane's rule is that game
   data belongs in `shared/data.js`, and a test-only hook that the server already
   has (`CK_WEATHER_TEST`) is the only one to use.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 13–15/18. Bead 74 is written as the continuation: read the
  `state` the applying turn sends **before** any further turn runs — hold the
  cycle until exactly one state after the force has arrived.
