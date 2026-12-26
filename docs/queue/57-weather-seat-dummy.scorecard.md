# Scorecard — Bead 57 — seat the dummy on the terrain (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-16-weather` (PR #65). Own
server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #65 unmerged** — the suite is 11/18.

## What I established

`findSpawns()` already returns `{x, y: surfaceY(t, x)}` — **the dummy is already
seated on the terrain surface**, so the hypothesis "seat the dummy" was wrong. The
real cause is the **angle**: `angle 0` travels horizontally and booms far away,
so `explode()` never lands on the dummy. `fire()` now uses `angle: 90, power: 0`
(straight up, comes back down on the shooter) — but the effect still does not
emit: `in=false out=false`, `hp 0 vs 0`.

The remaining reds are the same class: the Moon/wind reads are stale `st` (the
post-roll `state` is not awaited) and the Item Lock action is off-turn
(`"Not your turn"`).

`node test/weather.mjs` → **11/18**.

**Not fixed here, recorded, not hidden.** PR #65 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The "seat the dummy" hypothesis is ruled out** — the spawn y *is* the
   surface; the angle was the problem, and fixing it did not emit the effect.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 11/18. Bead 58 is written as the continuation: trace one
  `fire()` to see whether `explode()` runs at all and what it emits, then assert
  the effect on the emitted events with the shot landing on the dummy.
