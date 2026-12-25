# Scorecard — Bead 71 — arm the weather before the turn runs (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-16-weather` (PR #65). Own
server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #65 unmerged** — the suite is 13–16/18.

## The finding that changes everything

`forceWeather` is gated on the env:

```js
forceWeather(ws, id) {
  if (!process.env.CK_WEATHER_TEST || !this.room.match) return;
  this.pendingWeather = WEATHER[id] ? WEATHER[id] : null;
}
```

**My `:3811` server was started without `CK_WEATHER_TEST=1`, so `forceWeather`
was a no-op** — no weather was ever forced, which is why every per-turn effect
read 0 for fifteen beads. Restarted with `CK_WEATHER_TEST=1`, the suite moved to
**13/18 → 15/18 → 16/18** across three runs.

## What is not green

With the hook enabled, three runs give `13/18`, `15/18`, `16/18`, and the reds
are still the per-turn effects:

```
✗ the Moon healed 0, expected 80 of 1000
✗ the item action was not refused: []
✗ the wind angle went 0° → 0°, expected +45°
✗ Hurricane set the force to 11
```

The armed weather is applied on the turn that **follows** the force, and the
suite's turn handling does not reliably read that turn's state.

**Not fixed here, recorded, not hidden.** PR #65 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The suite must run against a server started with `CK_WEATHER_TEST=1`** —
   that is a precondition, and it was missing. Recorded so the next bead (and
   Kyle) does not lose it again.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 13–16/18 with the hook enabled. Bead 72 is written as the
  continuation: run the suite against `CK_WEATHER_TEST=1` and tie each forced
  weather to the turn that applies it.
