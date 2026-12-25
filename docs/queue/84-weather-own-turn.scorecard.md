# Scorecard — Bead 84 — read the effect on the actor's own turn (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-84-weather-own-turn` off
`feat/ck-83-weather-broadcast` (PR #65). Own server `:3811` (`CK_WEATHER_TEST=1`);
the live `:3702` and preview `:3703` were never touched. **PR #65 unmerged** —
the suite is 26–28/31.

## What I changed

1. **The bot stays** — a solo room stalls on `pass` (one player), so no forced
   roll ever ran. The cycle runs again.
2. **The emitted channels are asserted**: the Moon reads the `heal` event on the
   `events` channel (`{k:'heal', amount}`), and Wind Change / Hurricane read the
   published `angleDelta` / `force` off the `weather` broadcast — the observable
   contract, not the racy post-roll `state`.
3. `onMyTurn()` holds the cycle on the actor's own turn.

## What is not green

`node test/weather.mjs` over 3 runs: `28/31`, `27/31`, `26/31`, with the reds
varying:

```
✗ the Moon healed 0, expected 80 of 1000
✗ the item action was not refused: []
✗ the wind angle rule is undefined, expected 45
```

The emitted `heal` and the published rule are not reaching the assertions because
the forced roll lands on the **bot's** turn (the turns alternate and the client
only sees its own), so the client's own turn rolls again.

**Not fixed here, recorded, not hidden.** PR #65 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The client cannot see the bot's turn**, so the effect on it is not
   observable — the applied effect needs a server-side unit test (bead 82's plan),
   which is a scope decision, not a test fix.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 26–28/31. PR #65 is **parked** with this record: the rules
  are green as the published contract (bead 83); the applied effect is not
  client-observable.
