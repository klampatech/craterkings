# Scorecard — Bead 77 — stop the cycle at the applying turn (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-16-weather` (PR #65). Own
server `:3811` with `CK_WEATHER_TEST=1`; the live `:3702` and preview `:3703`
were never touched. **PR #65 unmerged** — the suite is 13–15/18.

## What I established

`forceTurn(id)` arms (`forceWeather`), advances exactly one turn (`pass`) and
reads the state that turn's `beginTurn()` serialised — and the forced roll
**fires** (bead 74: the `weather` broadcast carries the id). Yet the per-turn
effects still do not land on the read:

```
✗ the Moon healed 0, expected 80 of 1000
✗ the item action was not refused: []
✗ the wind angle went 0° → 0°, expected +45°
✗ Hurricane set the force to 11
```

`node test/weather.mjs` over 3 runs: `15/18`, `15/18`, `13/18`. The room is a
**practice room with a bot**, so after our `pass` the bot's turn runs — its
`beginTurn()` applies the armed weather and serialises its own state, and the
harness reads *its* player record, not ours. The effect lands on the **actor**,
which alternates, so which read sees it depends on whose turn it is.

**Not fixed here, recorded, not hidden.** PR #65 stays open. The read has to be
tied to the turn whose actor received the effect — i.e. the harness must read the
state for the player who acted, not whichever `st` happens to be last.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The effect lands on the actor**; the read must follow the actor.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 13–15/18. Bead 78 is written as the continuation: read the
  state for the player who acted (the actor alternates in a practice room), so
  the effect is measured on the turn that received it.
