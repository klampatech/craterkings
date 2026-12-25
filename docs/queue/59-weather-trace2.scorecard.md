# Scorecard — Bead 59 — trace one `fire()` (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-16-weather` (PR #65). Own
server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #65 unmerged** — the suite is 11/18.

## The trace (with the right import)

```js
import { genTerrain, runAction } from './shared/sim.js';
import { WEATHER } from './shared/data.js';
```

One `fire(760, 'mirelle', WEATHER.force)` with `angle: 90, power: 0`:

```
in-beam events: ["fire","trail","impact","terr","boom/explosive"]   hp 760
out  events:    ["fire","trail","impact","terr","boom/explosive"]   hp 760
```

**`explode()` runs and emits `boom/explosive` — but the dummy takes no damage**
(`hp 760` both in and out of the beam). So the blast is not reaching the player:
the boom happens at the **impact point**, which is not where the dummy sits, so
neither the Force beam nor the blast radius applies to it. That is why every
effect assertion reads `0 vs 0` — not because the weather rule is wrong, but
because **the shot never lands on the dummy**.

The same covers the rest: the Moon/wind/hurricane reads are stale `st` (the
post-roll `state` is not awaited) and the Item Lock action is off-turn
(`"Not your turn"`).

**Not fixed here, recorded, not hidden.** PR #65 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The trace is recorded** — it shows the boom running with no damage, which is
   the thing to fix (put the blast on the dummy).

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 11/18. Bead 60 is written as the continuation: land the
  blast on the dummy (or assert the effect on the emitted `boom` event's
  `beam`/`type` fields, which is what `explode()` actually sets), await the
  post-roll `state`, fire on the actor's own turn.
