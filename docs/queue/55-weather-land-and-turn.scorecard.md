# Scorecard — Bead 55 — land the boom, await the post-weather state (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-16-weather` (PR #65). Own
server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #65 unmerged** — the suite is 13/18.

## What I fixed

**Force and Thunder now assert the EMITTED effect, not an HP delta** that depends
on the boom landing on the dummy on random terrain:

- Force: `inBeam.events.some(e => e.beam)` must be true and `outBeam` false.
- Thunder: the `boom` event must carry `type === 'electric'`.

That greened the **Thunder/electric** check (it no longer fails).

## What is not green

`node test/weather.mjs` → **13/18**, with:

```
✗ the Force beam did not amplify: in=false out=false (hp 0 vs 0)
✗ the Moon healed -42, expected 80 of 1000
✗ the item action was not refused: ["Not your turn"]
✗ the wind angle went 45° → 45°, expected +45°
✗ Hurricane set the force to 0
```

`in=false out=false` means **no `beam` event is emitted at all** — `explode()`
computes `beam` from the weather only when the boom actually lands, and on this
terrain the `angle 0 / power 0` shot does not reach the dummy. The Moon/wind/
hurricane reads are stale `st` (the post-roll `state` is not awaited) and the
Item Lock action is fired off the actor's own turn.

**Not fixed here, recorded, not hidden.** PR #65 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **Asserting the emitted effect is the right move** (it removed one red); what
   remains is that the boom does not land and the reads are stale/off-turn.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 13/18. Bead 56 is written as the continuation: put the
  dummy at the impact point (or drive the shot so it lands), await the post-roll
  `state`, and fire on the actor's own turn.
