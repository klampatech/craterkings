# Scorecard — Bead 65 — fire AT the dummy (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-16-weather` (PR #65). Own
server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #65 unmerged** — the suite is 15/18.

## What I fixed

**Two-pass `fire()`**: run once to learn where the shot detonates (the `boom`
event carries `x, y`), then re-run with the dummy seated at **that** point, so the
blast lands on it and the multiplier is observable. No export added to
`shared/sim.js`.

That greened **Force** (`dmg × w.mult`, ×1.5) and **Thunder** (`type ===
'electric'` + `applyDamageChar`), which were the two damage-multiplier checks
that had read `0 vs 0` for six beads.

## What is not green

`node test/weather.mjs` over 3 runs: **15/18** each time, with the same three
reds — all per-turn effects, not multipliers:

```
✗ the Moon healed 0, expected 80 of 1000
✗ the item action was not refused: ["Not your turn"]
✗ the wind angle went 0° → 0°, expected +45°
```

- **Moon** heals 8 % of max HP on the turn the weather rolls — the read is a
  stale `st` (the post-roll `state` is not awaited).
- **Item Lock** refuses the item — but the action is fired off the actor's own
  turn, so it is refused for `"Not your turn"` instead.
- **Wind Change** shifts the angle +45° — same stale read.

**Not fixed here, recorded, not hidden.** PR #65 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The two-pass dummy is real progress** — the multiplier checks are now
   measuring something; what remains is the per-turn effects, which need the
   post-roll `state` and the actor's own turn.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 15/18. Bead 66 is written as the continuation: await the
  post-roll `state` for Moon/windChange and fire Item Lock on the actor's own
  turn.
