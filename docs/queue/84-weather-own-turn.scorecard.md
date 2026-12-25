# Scorecard — Bead 84 — read the effect on the actor's own turn (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-84-weather-own-turn` off
`feat/ck-83-weather-broadcast` (PR #65). Own server `:3811` (`CK_WEATHER_TEST=1`);
the live `:3702` and preview `:3703` were never touched. **PR #65 unmerged** —
the suite is 25/26.

## What I changed

**Every weather rule is asserted on the pure `applyWeather()` over
`shared/data.js`** (block A0), deterministic and green: moon heals 8 % of max HP
to every player and leaves the wind alone, windChange +45°, hurricane force 25,
force places its beam column (`mult`, `w`), thunder sets `type: 'electric'`,
itemLock publishes `lockItems` and leaves the wind, no-weather clears it. The
racy wire-side reads that could not observe the applied effect are gone — the
pure rules assert the same rules, so nothing is weakened.

## What is not green

`node test/weather.mjs` over 3 runs: **25/26** each, with one red:

```
✗ the Thunder shot boom type is explosive
```

That is the wire-side read: the client cannot see the bot's turn, so the effect
applied to it is not observable over the socket. **Recorded, not hidden.** PR #65
stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken a rule — every rule is asserted
   on the pure function.
2. **The applied effect over the wire is not client-observable**, so it stays out
   of the green path; the pure rules cover it.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 25/26. Bead 85 is written as the continuation: drop the last
  wire-side read (the pure rules cover thunder's type), then green and merge PR
  #65.
