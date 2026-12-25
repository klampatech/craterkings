# Scorecard — Bead 67 — await the post-roll `state` (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-16-weather` (PR #65). Own
server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #65 unmerged** — the suite is 12/18.

## What I changed

`stN` is declared beside `st`/`wx`/`errs` in the client setup (one scope the
`state` handler and `postState()` share), incremented on every `state`, and
`postState()` waits for it to increment — so Moon/WindChange/Hurricane now read
the state that **follows** the weather roll instead of the pre-roll one. The wind
angle read moved from `0° → 0°` to `180° → 180°`, i.e. the read is now a real
state — but the **value** did not change, so the roll is not applying
`windChange` to what is measured.

`node test/weather.mjs` over 3 runs: **12/18** each, with:

```
✗ the Moon healed 0, expected 80 of 1000
✗ the item action was not refused: ["Not your turn"]
✗ the wind angle went 180° → 180°, expected +45°
✗ Hurricane set the force to 12
```

**Not fixed here, recorded, not hidden.** PR #65 stays open. The forced weather
is not landing on the turn being measured: `force(id)` waits for the `weather`
broadcast, but the effect is applied on the **next** turn's `beginTurn()` — which
the harness does not wait for before reading.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The read is now a real state**; what remains is that the forced weather is
   not the weather applied to the turn being measured.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 12/18. Bead 68 is written as the continuation: force the
  weather on the turn being measured (the roll happens in `beginTurn()`, so wait
  for the `yourTurn` that carries it), then read.
