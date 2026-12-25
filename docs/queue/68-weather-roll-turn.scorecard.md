# Scorecard — Bead 68 — force the weather on the turn being measured (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-16-weather` (PR #65). Own
server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #65 unmerged** — the suite is 12/18 and unstable.

## What I changed

`postState()` is now awaited before the Wind Change and Hurricane reads too
(bead 67 did it for Moon), so all three read the state that **follows** the roll.

## What is not green

`node test/weather.mjs` → **12/18** on both runs, and the reds **move between
runs**:

```
✗ the Moon healed 0, expected 80 of 1000
✗ the item action was not refused: ["Not your turn"]
✗ the wind angle went 0° → 0°, expected +45°
✗ Hurricane set the force to 2
✗ the Force beam has no position: undefined
✗ the Thunder shot boom type is explosive
```

The last two are the Force/Thunder checks that bead 65 greened — they are now
reading `undefined` / `explosive`, i.e. **the suite is not deterministic**: which
checks fail depends on the run. The weather is rolled per turn in `beginTurn()`,
and the suite auto-passes on every `yourTurn`, so the turn whose state is being
measured is not the turn the forced weather was applied to — and the read races
it.

**Not fixed here, recorded, not hidden.** PR #65 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The suite is not deterministic**, so fixing it needs the roll and the read
   tied to the same turn — bead 69 writes that.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 12/18, reds varying between runs. Bead 69 is written as
  the continuation: tie the forced weather to the turn being measured.
