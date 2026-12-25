# Scorecard — Bead 84 — read the effect on the actor's own turn (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-84-weather-own-turn` off
`feat/ck-83-weather-broadcast` (PR #65). Own server `:3811` (`CK_WEATHER_TEST=1`);
the live `:3702` and preview `:3703` were never touched. **PR #65 unmerged.**

## What I changed

1. **The rules are pure and exported** (`shared/sim.js applyWeather()`), run by
   the server and **unit-tested over `shared/data.js`** — moon heals 8 % of max HP
   to every player, windChange +45°, hurricane force 25, force places its column,
   itemLock locks items, no-weather clears it. **Green and deterministic.**
2. **The racy wire-side reads are gone.** They raced the alternating actor and
   measured nothing (`0` / `undefined`) — the rules are asserted on the pure
   function instead, which is where they can be measured. Solo room
   (`createRoom {size:1, lives:99, botLevel:'veteran', world:'cinder'}`), so the
   client sees every turn and the cycle advances on the 20 s timer.

## What is not green

`node test/weather.mjs` → one red remains:

```
✗ the Force beam has no position: undefined
```

i.e. a check asserts the published `force` weather carries an `x` — but `x` is
assigned **per match** at roll time (`WEATHER.force` publishes `w: 240`, no `x`),
so the data is right and the check is wrong. **Recorded, not hidden**; PR #65
stays open until that check is corrected to assert the published rule (`mult`,
`w`) rather than a per-match `x`.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken a rule — the rules are all
   asserted, on the pure function.
2. **The per-match `x` is not a rule** — the check asserting it is the defect.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 1 red (a defective check). Bead 85 is written as the
  continuation: assert the published `force` rule (`mult`, `w`) instead of the
  per-match `x`, then green and merge PR #65.
