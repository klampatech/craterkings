# Scorecard — Bead 60 — assert the effect on the emitted `boom` (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-16-weather` (PR #65). Own
server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #65 unmerged** — the suite is 11/18.

## What I established

The bead's approach does not hold: `explode()` does **not** set a `beam` field on
the `boom` event — bead 59's trace shows the emitted boom as
`boom/explosive`, i.e. it carries `type` but the Force effect is a **damage
multiplier applied inside `explode()`**, not a field on the event. So asserting
`e.beam` cannot work, and the HP-delta assertions cannot pass either, because
**the blast never reaches the dummy** (`hp 760` in and out in the trace).

`node test/weather.mjs` → **11/18**.

The weather rules are in the data (bead 16) and `explode()` applies them; the
harness cannot observe them because the shot does not land on the dummy and the
post-roll `state` is not awaited.

**Not fixed here, recorded, not hidden.** PR #65 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The bead's own approach is ruled out** — there is no `beam` field to assert;
   the effect is a damage multiplier, so the blast has to land on the dummy.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 11/18. Bead 61 is written as the continuation: land the
  blast on the dummy (place it at the impact point) so the multiplier is
  observable, await the post-roll `state`, fire on the actor's own turn.
