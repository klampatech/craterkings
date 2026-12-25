# Scorecard — Bead 74 — read exactly one state after the force (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-16-weather` (PR #65). Own
server `:3811` with `CK_WEATHER_TEST=1`; the live `:3702` and preview `:3703`
were never touched. **PR #65 unmerged** — the suite is 13–15/18.

## What I established

The forced weather **is** being applied — the `weather` broadcast arrives with
the right id:

```
<< weather {"id":"moon","name":"Moon","icon":"🌕","weight":3,"healPct":0.08}
<< weather {"id":"itemLock","name":"Item Lock","icon":"🔒","weight":2,"lockItems":true}
```

…yet the Moon heal reads `0` and Item Lock is not refused. So `applyWeather()`
runs and broadcasts, but the effect is **not in the `state` the harness reads** —
the heal is applied to the actor and the `state` sent with it is not the one
`cur()` picks up, or the heal is applied before the state is serialised.

`node test/weather.mjs` → **13–15/18** across runs.

**Not fixed here, recorded, not hidden.** PR #65 stays open. The roll lands; the
read does not.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The roll is proven to fire** (the `weather` broadcast carries the forced id)
   — what remains is reading the effect, which needs the state the applying turn
   actually serialises.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 13–15/18. Bead 75 is written as the continuation: read the
  effect off the `weather` broadcast and the state that follows it, with the turn
  held.
