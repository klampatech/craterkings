# Scorecard — Bead 42 — confirm blue's hand-off (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-2` (PR #63).
Own server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #63 unmerged** — the suite is 13–16/17.

## The trace — the cycle works, blue is alive

Two clients, `createRoom {mode:'score', size:1, world:'verdant', lives:5}`, two
`select`s, `startMatch`, then red fires S1 and both are observed for 6 s:

```
red  TURN 1 pid p103
blue TURN 1 pid p104
MATCH p103:colonel:… p104:marlo:…
turns red=1 blue=1
blue rec: {"alive":true,"lives":5,"due":27}
```

**Both clients get their own turns and blue is alive with 5 lives.** So the
hand-off is not broken: blue's turn arrives after red's action, exactly as
`beginTurn()` should do. The respawn/alive hypothesis is **ruled out** — blue is
`alive: true, lives: 5`.

## What is therefore wrong

The **suite's own waits**, not the game: `node test/turn-economy.mjs` over 3 runs
gave `16/17`, `13/17`, `13/17`, with `✗ blue never got its own turn` as the
residual red (and 4 reds in the 13/17 runs). The probe drives the same room and
blue gets its turn in ~1.5 s, so the suite's `ownTurn(b)` window (400 × 25 ms =
10 s) is not the issue either — the suite's blocks are racing each other: an
earlier block's `turnN` arithmetic leaves `n0` one turn ahead, so a later block
waits for a turn that has already passed.

**Not fixed here, recorded, not hidden.** PR #63 stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The hand-off is confirmed working** — the trace rules out the alive/respawn
   hypothesis, so the fix belongs in the suite's per-block turn arithmetic.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/63 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 13–16/17. Bead 43 is written as the continuation: make
  every block wait for the NEXT `yourTurn` it has not yet consumed (a single
  shared queue), not per-block counters that drift.
