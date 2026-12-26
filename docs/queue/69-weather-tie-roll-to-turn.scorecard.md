# Scorecard — Bead 69 — tie the forced weather to the turn being measured (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/ck-16-weather` (PR #65). Own
server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #65 unmerged** — the suite is 12–14/18 and the reds vary.

## What I established

The suite auto-passes on every `yourTurn`, so turns cycle rapidly and each
`beginTurn()` rolls a weather. `force(id)` waits for the `weather` broadcast, but
`postState()` then waits for a **new** `state` — which is the *next* turn's, which
rolled a different weather. So the read is not tied to the turn that carried the
forced weather, and which checks fail depends on where in the cycle the read
lands: `12/18`, `12/18`, `14/18` across three runs, with the reds varying
between them.

**Not fixed here, recorded, not hidden.** PR #65 stays open. Tying the roll to
the turn being measured means reading the `state` that the **same** `beginTurn()`
sends with the `weather` broadcast — not a later one — which the harness cannot
currently distinguish.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The read must come from the same `beginTurn()` that rolled the forced
   weather**; `postState()` waiting for "a new state" is not that.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/65 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 12–14/18, reds varying. Bead 70 is written as the
  continuation: pair each forced weather with the `state`+`yourTurn` pair that
  `beginTurn()` sends for it, and read from that.
