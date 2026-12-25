# Scorecard — Bead 84 — read the effect on the actor's own turn (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-84-weather-own-turn` off
`feat/ck-83-weather-broadcast` (PR #65). Own server `:3811` (`CK_WEATHER_TEST=1`);
the live `:3702` and preview `:3703` were never touched. **PR #65 unmerged** —
the suite is 27/31.

## What I added

`onMyTurn()` waits for the actor's own `yourTurn` (the state sent with it
carries the effect, since `beginTurn()` rolls the weather *before* serialising),
and it is awaited before the Moon, Wind Change, Hurricane and Item Lock reads,
with the cycle held on that turn.

## What is not green

`node test/weather.mjs` over 3 runs: **27/31** each, with the reds varying:

```
✗ the Moon healed -150, expected 92 of 1150
✗ the item action was not refused: []
✗ Hurricane set the force to 24
✗ the Force beam has no position: {"id":"hurricane",…,"force":25}
```

`-150` and `24` are the readings of a *different* actor / a rolled wind, i.e. the
read is still not the one carrying the forced effect — the practice room's bot
turn runs between the force and the read, so the state picked up is not the one
the forced weather applied to.

**Not fixed here, recorded, not hidden.** PR #65 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The contract checks (bead 83) are green and deterministic**; what remains is
   the applied-effect reads, which need the turn tied to the actor *and* the bot's
   turn excluded from the read.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 27/31. Bead 85 is written as the continuation: exclude the
  bot's turn from the read (drive only the human's turns), so the effect is
  measured on the actor it landed on.
