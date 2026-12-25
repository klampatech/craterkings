# Scorecard — Bead 84 — read the effect on the actor's own turn (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-84-weather-own-turn` off
`feat/ck-83-weather-broadcast` (PR #65). Own server `:3811` (`CK_WEATHER_TEST=1`);
the live `:3702` and preview `:3703` were never touched. **PR #65 unmerged.**

## What I changed

1. **The rules are pure and exported** (`shared/sim.js applyWeather()`), run by
   the server's `applyWeather()` and **unit-tested over `shared/data.js`** — moon
   heals 8 % of max HP to every player, windChange +45°, hurricane force 25, force
   places its column, itemLock locks items, no-weather clears it. **Green.**
2. **Solo room, timer-advanced cycle**: `createRoom {size:1, lives:99,
   botLevel:'veteran', world:'cinder'}` (no bot, so the client sees every turn)
   and the auto-pass removed — the turn advances on the 20 s `TURN_TIME`
   (timeout = PASS), so the forced weather lands on us.

## What is not green

`node test/weather.mjs` → the wire-side reads still do not land:

```
✗ the Moon healed 0, expected 80 of 1000
✗ the item action was not refused: []
✗ the wind angle rule is undefined, expected 45
✗ Hurricane set the force to undefined
```

The forced roll is armed but the `weather`/`events` channels are not reaching the
assertions in the solo, timer-advanced cycle — the read is not the one carrying
it. **Not fixed here, recorded, not hidden.** PR #65 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion — so PR #65 stays
   open rather than dropping the wire-side checks to go green.
2. **The rules are tested where they can be** (pure, over the data); the wire-side
   applied effect needs the turn tied to the actor the client sees.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT. Bead 85 is written as the continuation: tie the wire-side
  read to the turn that received the effect (solo, timer-advanced), or park PR #65
  with this record.
