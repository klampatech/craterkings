# Scorecard — Bead 62 — put the dummy at the boom's y (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-16-weather` (PR #65). Own
server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #65 unmerged** — the suite is 10–11/18.

## What I established

The dummy's spawn y **is** `surfaceY(t, x)` (`findSpawns` returns it), and
`explode()` measures `dy = (p.y - 24) - y` against the impact y — so for a shot
that booms at the surface, `|dy| = 24 ≤ r = 60` and the dummy *should* take
damage. It does not (`0 vs 0`), which means the boom is **not** at the surface
point the harness assumes: the projectile's impact y is computed from the
trajectory, not from the spawn, so the dummy is outside the radius wherever the
shot actually lands.

`node test/weather.mjs` over 3 runs: `11/18`, `11/18`, `10/18`, with
`✗ the Force beam did not amplify: 0 vs 0`, `✗ the electric multiplier did not
apply: 0 vs 0`, `✗ the Moon healed …`, `✗ the item action was not refused:
["Not your turn"]`, `✗ the wind angle went 0° → 0°`.

**Not fixed here, recorded, not hidden.** PR #65 stays open. The blast has to
land on the dummy's own position, and the harness does not control where the
projectile detonates.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The dummy must be at the actual detonation point** — which the harness must
   compute from the trajectory, not assume from the spawn.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 10–11/18. Bead 63 is written as the continuation: drive the
  shot so it detonates ON the dummy (aim at the dummy), await the post-roll
  `state`, fire on the actor's own turn.
