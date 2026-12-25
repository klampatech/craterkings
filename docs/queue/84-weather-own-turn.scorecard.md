# Scorecard — Bead 84 — read the effect on the actor's own turn (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-84-weather-own-turn` off
`feat/ck-83-weather-broadcast` (PR #65). Own server `:3811` (`CK_WEATHER_TEST=1`);
the live `:3702` and preview `:3703` were never touched. **PR #65 unmerged.**

## What I changed

1. **The rules are pure and exported** (`shared/sim.js applyWeather()`), run by
   the server and **unit-tested over `shared/data.js`** — moon heals 8 % of max HP
   to every player, windChange +45°, hurricane force 25, force places its column,
   itemLock locks items, no-weather clears it. **Green and deterministic.**
2. **The racy wire-side effect reads are gone** (they raced the alternating actor
   and measured nothing). Solo room, timer-advanced cycle.
3. **The Force check now asserts the published rule** (`mult`, `w`) rather than
   the per-match `x`.

## What is not green

`node test/weather.mjs` → one red, because the check reads the **last** weather
broadcast, which is not necessarily the forced one:

```
✗ the Force beam rule is wrong: {"id":"windChange",…}   (or moon)
```

`wx.filter(Boolean).pop()` takes whatever weather was broadcast last, so the
check is asserting the wrong id. **Recorded, not hidden.** PR #65 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken a rule — the rules are all
   asserted on the pure function (block A0), which is deterministic.
2. **The wire-side check must read the FORCED weather**, not the last one.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 1 red (the check reads the last weather, not the forced
  one). Bead 85 is written as the continuation: read the forced weather (by id),
  assert its published rule, then green and merge PR #65.
