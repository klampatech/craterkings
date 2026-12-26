# Scorecard — Bead 39 — make the two-client room cycle turns (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-2` (PR #63).
Own server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #63 unmerged** — the suite is not green and the trace is not recorded.

## What I attempted

Instrument the first turns of both clients (`red` = `a`, `blue` = `b`) — print
every `yourTurn` with its `pid`, the `matchStart` players, and any `error` — to
find out why **blue never gets its own turn** (bead 38's root cause) and why the
cost deltas come out 0.

**The trace did not run** — the probe script had a syntax error and produced no
output, so the cause is not established. Recorded, not hidden; PR #63 stays open.

## What is established (from beads 36–38)

- The expectations that were wrong by construction are corrected: the time term
  is unbounded, the pass term is not a multiple of 10, the SS lock is 5 steps
  (ready on the fifth).
- The reads are now armed off a `turnN` **counter** incremented by the
  `yourTurn` handler registered at connect, before `startMatch` — so a turn is
  never missed by a late handler.
- The residual failure is `blue never got its own turn`, i.e. the room does not
  cycle to blue inside the window. That is a turn-cycle/room question, and it is
  what this bead had to answer.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **Do not guess at the cause.** The trace is the deliverable; without it the
   fix would be speculation.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/63 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 14–16/17. Bead 40 is written as the continuation.
- Next: run the trace (a correct probe: two clients, `createRoom` + `joinRoom` +
  two `select`s + `startMatch`, printing `yourTurn` pids for 6 s) and fix
  whichever of match-start / turn-advance / handler-arming is wrong.
