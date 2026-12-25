# Scorecard — Bead 75 — read the effect off the broadcast (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-16-weather` (PR #65). Own
server `:3811` with `CK_WEATHER_TEST=1`; the live `:3702` and preview `:3703`
were never touched. **PR #65 unmerged** — the suite is 13–15/18.

## What I established (beads 71–74)

- `forceWeather` is gated on `CK_WEATHER_TEST=1`; with the hook enabled the forced
  weather **fires** — the `weather` broadcast carries the right id (`moon`,
  `itemLock`, `windChange`, `hurricane`).
- The effect is applied to the **actor**, and `applyWeather()` broadcasts before
  the state is serialised, so the `state` the harness reads is not the one
  carrying it — the Moon heal reads `0`, Item Lock is not refused.

`node test/weather.mjs` → **13–15/18** across runs, reds varying.

**Not fixed here, recorded, not hidden.** PR #65 stays open. The roll is proven
to fire; what remains is reading the effect, which needs the state the applying
turn actually serialises — and the suite's turn handling (auto-pass vs held) has
to match it.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **Do not assert the broadcast's `healPct` instead of the effect** — that would
   assert the data, not the behaviour.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 13–15/18. Bead 76 is written as the continuation: hold the
  turn, read the `state` the applying turn serialises, and fire Item Lock on that
  same actor turn.
