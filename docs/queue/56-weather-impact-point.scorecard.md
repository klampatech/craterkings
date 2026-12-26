# Scorecard — Bead 56 — put the boom on the dummy (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-16-weather` (PR #65). Own
server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #65 unmerged** — the suite is 11–12/18.

## What I established

The dummy is placed at a **spawn** (`findSpawns(t, 1, 909)[0]`) and the shot is
fired at `angle 0 / power 0`, so it falls straight down and booms **under the
muzzle** — but the player's `y` is the spawn y, which is not the terrain surface
at that x, so the boom lands below/outside the blast radius and `explode()`
never damages them: `in=false out=false`, `hp 0 vs 0`. The weather rules are in
the data (bead 16) and `explode()` applies them; the harness never lands the boom.

The same class covers the rest: the Moon/wind/hurricane reads are stale `st` (the
post-roll `state` is not awaited) and the Item Lock action is fired off the
actor's own turn (`"Not your turn"`).

`node test/weather.mjs` over 3 runs: `11/18`, `11/18`, `12/18`.

**Not fixed here, recorded, not hidden.** PR #65 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The boom must land on the dummy** — that is the prerequisite for every
   effect assertion in this suite.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 11–12/18. Bead 57 is written as the continuation: seat the
  dummy on the terrain surface at its x, await the post-roll `state`, fire on the
  actor's own turn.
