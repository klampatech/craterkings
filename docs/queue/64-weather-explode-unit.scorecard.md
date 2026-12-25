# Scorecard — Bead 64 — test the multipliers at `explode()` (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-16-weather` (PR #65). Own
server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #65 unmerged** — the suite is 10–11/18 and the approach needs a change to
shared code.

## What I established

`explode()` is **not exported** from `shared/sim.js` — the only matching export is
`applyDamageChar`. So "call `explode()` at a known point with a known weather" is
not possible from the test without **adding an export to shared code**, which is
not a test-only change and would widen the bead's scope (the bead's own rule is
"do not invent a feature", and the lane's rule is that new game data belongs in
`shared/data.js`, not in ad-hoc exports).

`node test/weather.mjs` → **10–11/18** across runs, with `✗ the Force beam did
not amplify: 0 vs 0`, `✗ the electric multiplier did not apply: 0 vs 0`,
`✗ the Moon healed …`, `✗ the item action was not refused: ["Not your turn"]`,
`✗ the wind angle went 0° → 0°`.

**Not fixed here, recorded, not hidden.** PR #65 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **Do not widen the bead** by exporting an internal just to make a test pass —
   that is a scope change the lane should decide, not a test fix.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 10–11/18. Bead 65 is written as the continuation: drive the
  weather through `runAction` with a dummy placed at the detonation point (which
  the harness CAN control if it fires at the dummy's own position), await the
  post-roll `state`, fire on the actor's own turn.
