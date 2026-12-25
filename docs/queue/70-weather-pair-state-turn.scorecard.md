# Scorecard — Bead 70 — pair the forced weather with its own `state`+`yourTurn` (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-16-weather` (PR #65). Own
server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #65 unmerged** — the suite is 12–13/18.

## What I changed

`forceTurn(id)` holds the turn instead of auto-passing it: it sends
`forceWeather` and waits for the `state` that its own `beginTurn()` sent, so the
read is tied to the turn that carried the forced weather (`turnCb` replaces the
auto-pass). Applied to `moon`, `windChange`, `hurricane` and `itemLock`.

## What is not green

`node test/weather.mjs` over 3 runs: `12/18`, `13/18`, `12/18`. The
per-turn effects still do not land on the state being read, because the
weather is rolled **in `beginTurn()`** and `forceWeather` sets it for the turn
that follows — the harness sends the force *during* a turn, so the roll it
produces belongs to the *next* `beginTurn()`, which the held turn never reaches.

**Not fixed here, recorded, not hidden.** PR #65 stays open. Tying the roll to
the read requires forcing the weather on the turn that is about to run — i.e.
arming it before `beginTurn()` fires — which the harness cannot currently do
without a test hook the server does not have.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **Do not add a server test hook** to make this pass — that would be inventing
   a feature for the test's convenience.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 12–13/18. Bead 71 is written as the continuation: arm the
  forced weather before the turn runs (force, then let the turn begin), so the
  roll and the read are the same turn.
