# Scorecard — Bead 61 — land the blast on the dummy (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-16-weather` (PR #65). Own
server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #65 unmerged** — the suite is 10–11/18.

## What I established

`explode()` **excludes the shooter** from their own blast
(`if (o.srcPid === p.pid && !o.selfHurt) continue`), which is why the dummy —
which *was* the shooter — took no damage. `fire()` now carries a **separate
dummy** at the spawn point, and the assertions are back on the HP delta
(`dmgOf()`).

But the dummy still takes **0**: `explode()` measures
`dy = (p.y - 24) - y` against the **impact** y, and the dummy sits at the spawn
y, not at the boom's y — so `d > r` and it is skipped. The blast has to land on
the dummy's own position, which the harness does not control.

`node test/weather.mjs` over 3 runs: `10/18`, `10/18`, `11/18`, with
`✗ the Force beam did not amplify: 0 vs 0`, `✗ the electric multiplier did not
apply: 0 vs 0`, `✗ the Moon healed -67`, `✗ the item action was not refused:
["Not your turn"]`, `✗ the wind angle went 0° → 0°`.

**Not fixed here, recorded, not hidden.** PR #65 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The dummy must be at the boom's y** — that is the prerequisite for every
   damage assertion in this suite.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 10–11/18. Bead 62 is written as the continuation: place
  the dummy at the boom's y (or fire at the dummy), await the post-roll `state`,
  fire on the actor's own turn.
