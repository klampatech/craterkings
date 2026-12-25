# Scorecard — Bead 63 — aim the shot at the dummy (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-16-weather` (PR #65). Own
server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #65 unmerged** — the suite is 10–11/18.

## What I established

Aiming the shot at the dummy does not change the outcome: `runAction` with
`angle: 90, power: 0` launches, trails, impacts and **detonates** (`boom` is
emitted) — but the detonation point is computed from the trajectory, not from the
dummy's position, so the dummy is outside the blast radius and takes 0
(`0 vs 0`). `explode()` also **excludes the shooter** unless `selfHurt`, and
measures `dy = (p.y - 24) - y` against the impact y.

`node test/weather.mjs` over 3 runs: `10/18`, `10/18`, `11/18`, with
`✗ the Force beam did not amplify: 0 vs 0`, `✗ the electric multiplier did not
apply: 0 vs 0`, `✗ the Moon healed …`, `✗ the item action was not refused:
["Not your turn"]`, `✗ the wind angle went 0° → 0°`.

**Not fixed here, recorded, not hidden.** PR #65 stays open. The harness cannot
make the blast land on a dummy it does not control, and the weather rules are
correct in the data (bead 16).

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The effect is a damage multiplier on a blast that must land** — asserting it
   through a shot the harness cannot aim is the wrong test shape. The right test
   is on `explode()`'s own inputs (a blast at a known point with a known weather),
   which bead 64 writes.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 10–11/18. Bead 64 is written as the continuation: test the
  weather multipliers by calling `explode()` at a known point with a dummy inside
  the radius, and the per-turn effects (Moon/heal, windChange, hurricane,
  itemLock) off the post-roll `state` on the actor's own turn.
