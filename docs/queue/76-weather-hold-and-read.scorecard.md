# Scorecard — Bead 76 — hold the turn and read the applied state (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-16-weather` (PR #65). Own
server `:3811` with `CK_WEATHER_TEST=1`; the live `:3702` and preview `:3703`
were never touched. **PR #65 unmerged** — the suite is 13–16/18.

## What I established

The suite holds the turn (`turnCb` is null, so `yourTurn` does not auto-pass),
arms the weather (`forceWeather`) and advances (`pass`), so the next
`beginTurn()` applies `pendingWeather` and serialises the state **with** the
effect — and `cur()` reads from it. The forced roll **fires** (bead 74: the
`weather` broadcast carries the id).

Yet the per-turn effects still do not land on the read:

```
✗ the Moon healed 0, expected 80 of 1000
✗ the item action was not refused: []
✗ the wind angle went 0° → 0°, expected +45°
✗ Hurricane set the force to 11
```

`node test/weather.mjs` over 3 runs: `13/18`, `16/18`, `13/18` — the reds vary
between runs, so which checks fail depends on where in the cycle the read lands.

**Not fixed here, recorded, not hidden.** PR #65 stays open. The effect is
applied to the actor by `applyWeather()`, which broadcasts `weather` *before*
the state is serialised, so the state the harness picks up is not the one
carrying it — and with the turn held the cycle does not run again, so the read
is of the turn that ran *before* the force.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **Do not assert the broadcast's data instead of the effect.**

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 13–16/18, reds varying. Bead 77 is written as the
  continuation: arm the weather, let the turn that applies it run, and read from
  the state it serialises — with the cycle stopped at exactly that turn.
