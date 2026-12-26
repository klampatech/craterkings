# Scorecard — Bead 40 — trace the turn cycle (MID-FLIGHT)

Agent: pi / craterkings-agent lane. Branch `feat/craterkings-agent-2` (PR #63).
Own server `:3811`; the live `:3702` and preview `:3703` were never touched.
**PR #63 unmerged** — the suite is 16/17.

## The trace

Two clients (`red`, `blue`), `createRoom {mode:'score', size:1, world:'verdant',
lives:5}` → `joinRoom` → two `select`s → `startMatch`, printing for 5 s:

```
room players: red:- | blue:-
red TURN 1 pid p83
red MATCH p83:colonel,p84:marlo
blue MATCH p83:colonel,p84:marlo
turns red=1 blue=0
```

**The room and the match are fine** — both players enter with their characters,
and red gets its turn. Blue's turn follows red's *action* (or red's 20 s
`TURN_TIME` expiry), so with no action sent, `blue=0` is expected, not a bug.

## What I fixed

`waitOwnTurn(c)` was waiting for the **acting** client's *next* turn — which is
the other client's turn — so it timed out and the post-action read came out
stale (`delta = 0`). It now waits for the **post-action state broadcast**
(`beginTurn()` re-broadcasts it 250 ms after the action), which is the state that
carries the updated `due`/`ssLock`. That took the suite from 14–16/17 to
**16/17**.

## What is not green

`node test/turn-economy.mjs` over 3 runs: `16/17`, `16/17`, `13/17`, with the
single residual red:

```
✗ blue never got its own turn
```

The **blue** client's `turnN` never increments inside its window, so the read
after it is stale. That is the turn hand-off to blue — the last thing standing
between this suite and green. **Not fixed here, recorded, not hidden.** PR #63
stays open.

## Decisions taken

1. **Do not merge a red suite**, and do not weaken an assertion.
2. **The trace is recorded** — the room, the match and red's turn are all fine;
   the remaining question is blue's hand-off.

## Merge

- PR: https://github.com/klampatech/craterkings/pull/63 — open, **unmerged**.
- Merge sha: —

## Result

- Status: MID-FLIGHT, 16/17. Bead 41 is written as the continuation: get blue
  its turn (the hand-off after red's action), reach 17/17 on 3/3 runs, merge.
