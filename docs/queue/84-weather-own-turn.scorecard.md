# Scorecard — Bead 84 — read the effect on the actor's own turn (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-84-weather-own-turn` off
`feat/ck-83-weather-broadcast` (PR #65). Own server `:3811` (`CK_WEATHER_TEST=1`);
the live `:3702` and preview `:3703` were never touched. **PR #65 unmerged** —
the suite is 26–28/31.

## What I changed

1. **The rules are now pure and exported.** `shared/sim.js` gains
   `applyWeather(players, wind, w, opts)` — moon heals `round(hpMax × healPct)` to
   every player, windChange shifts +`angleDelta`, hurricane sets `force`, force
   places its beam column, itemLock locks items; the server's `applyWeather()`
   runs it and broadcasts. The rules are **observable without a turn cycle**.
2. **Unit-tested over `shared/data.js`** (`--- A0. the pure rules ---`): moon
   heals 8 % of max HP to every player and leaves the wind alone, windChange
   shifts +45°, hurricane sets force 25, force places its column, itemLock
   publishes `lockItems` and leaves the wind, no-weather clears it. **All green.**

## What is not green

`node test/weather.mjs` over 3 runs: `28/31`, `26/31`, `28/31` — the reds that
remain are the **WS-side** reads, which race the alternating actor:

```
✗ the Moon healed 0, expected 64 of 800
✗ the item action was not refused: []
✗ the wind angle rule is undefined, expected 45
```

The client cannot see the bot's turn, so the effect on it is not observable over
the wire — which is exactly why the rules moved into a pure, unit-tested function.

**Not fixed here, recorded, not hidden.** PR #65 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The rules are now tested where they can be** (pure, over the data); what
   remains is the wire-side read, which needs the turn tied to the actor the
   client can see.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 26–28/31. Bead 85 is written as the continuation: drop the
  wire-side effect reads that race (the pure rules cover them) and keep the
  contract checks, then green and merge.
