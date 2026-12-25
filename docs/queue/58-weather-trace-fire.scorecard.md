# Scorecard — Bead 58 — trace one `fire()` (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-16-weather` (PR #65). Own
server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #65 unmerged** — the suite is 11/18 and the trace is not recorded.

## What I established

`shared/sim.js` exports `findSpawns`, `genTerrain` and `runAction` — **not**
`WEATHER` (that lives in `shared/data.js`, which is where `test/weather.mjs`
imports it from). My trace script imported `WEATHER` from `sim.js` and failed, so
**the trace was not produced** and the cause of `in=false out=false` is not
established. Recorded, not hidden; PR #65 stays open.

## What is established (beads 55–57)

- The dummy's spawn y **is** the terrain surface (`findSpawns` returns
  `surfaceY(t, x)`), so "seat the dummy" was the wrong hypothesis.
- `angle 0` travels horizontally; `angle 90` goes straight up and lands back on
  the shooter. That correction is in `fire()`.
- The effect still does not emit (`in=false out=false`, `hp 0 vs 0`), and the
  Moon/wind reads are stale `st` with the Item Lock action off-turn.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **Do not guess at the cause** — the trace is the deliverable.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 11/18. Bead 59 is written as the continuation: import
  `WEATHER` from `shared/data.js`, trace one `fire()`, and assert the emitted
  events.
