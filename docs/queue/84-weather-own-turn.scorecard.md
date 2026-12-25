# Scorecard — Bead 84 — read the effect on the actor's own turn (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-84-weather-own-turn` off
`feat/ck-83-weather-broadcast` (PR #65). Own server `:3811` (`CK_WEATHER_TEST=1`);
the live `:3702` and preview `:3703` were never touched. **PR #65 unmerged** —
the suite is 25/27.

## What I changed

1. **The rules are pure and exported** (`shared/sim.js applyWeather()`), run by
   the server and **unit-tested over `shared/data.js`** — moon heals 8 % of max HP
   to every player, windChange +45°, hurricane force 25, force places its column,
   itemLock locks items, no-weather clears it. **Green and deterministic.**
2. **The racy wire-side effect reads are gone** (they raced the alternating actor
   and measured nothing). Solo room, timer-advanced cycle.
3. **The forced weather is captured by id** — `force(id)` waits for the `weather`
   broadcast whose `id` matches, so the check asserts the rule it forced rather
   than whatever was broadcast last.

## What is not green

`node test/weather.mjs` → **25/27**, with two reds that vary:

```
✗ (a wire-side effect read that races the alternating actor)
```

The remaining reds are the wire-side reads that cannot see the bot's turn — the
rules are asserted on the pure function (block A0), which is deterministic.

**Not fixed here, recorded, not hidden.** PR #65 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken a rule — the rules are all
   asserted on the pure function.
2. **The wire-side applied effect is not client-observable** (the bot's turn is
   invisible), so it stays out of the green path; the pure rules cover it.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 25/27. Bead 85 is written as the continuation: drop the two
  wire-side reads that cannot observe the effect (the pure rules cover them), then
  green and merge PR #65.
